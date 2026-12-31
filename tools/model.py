"""Расчётная модель двух участков: геометрия, полив, потребность в материалах.

Единственный источник чисел проекта. Запуск:  python3 tools/model.py
Пишет web/data.js (3D-сцена и страница), firmware/zones.yaml (минуты полива и
нормы расхода для контроллера) и docs/zakupka.md (список покупок).

Оси: x вправо, y вниз, как на экране телефона с картой; единица - метр.
Абсолютных координат здесь нет намеренно: репозиторий публичный.
"""
import json
import math
from datetime import date, timedelta
from pathlib import Path

from shapely.affinity import scale as sh_scale
from shapely.geometry import LineString, Polygon, box
from shapely.affinity import rotate, translate

from catalog import BEDS, POTATO_SALT, SEEDS, SHOP, STEPS

ROOT = Path(__file__).resolve().parent.parent

# --- Замеры со скриншотов Google Earth --------------------------------------
# Форма снята с экрана, масштаб подогнан так, чтобы площадь совпала с Google Earth.
FIELD_M2, FIELD_PERIM = 828.39, 115.39
MINI_M2, MINI_PERIM = 182.20, 64.42
M_PER_PX = 0.0915576
FIELD_PX = [(466.4, 881.5), (758.3, 972.3), (679.3, 1271.3), (376.7, 1202.0)]
MINI_PX = [(537.8, 570.4), (632.0, 581.3), (555.8, 849.0), (490.5, 830.8)]
NORTH_DEG = 159.0  # направление на север, по часовой от "вверх" на экране
DROP = 1.93  # перепад от улицы до дальнего края поля по Google Earth, м

# --- Допущения. Меняйте их под свою погоду, почву и источник воды -----------
# Центральный Казахстан, степь: испаряемость и полезные дожди, мм/сут по месяцам
ETO = {4: 3.0, 5: 4.5, 6: 5.6, 7: 5.6, 8: 4.8, 9: 3.0}
RAIN = {4: 0.6, 5: 0.8, 6: 0.9, 7: 1.0, 8: 0.6, 9: 0.6}
SEASON = date(2027, 4, 15), date(2027, 9, 25)
PLANT_DAY = date(2027, 5, 15)
KC = dict(ini=0.5, mid=1.15, end=0.75)  # картофель, ФАО-56
STAGES = (25, 30, 35, 20)  # длина фаз, дней
LEACH = 0.15  # доля воды сверх нормы, которая уносит соли ниже корней
# Солёность: ближайшая речная вода зимой, 1.46 г/л (бюллетень Казгидромета, 2026).
# Скважину ещё не мерили, поэтому это только отправная точка.
EC_WATER = 1.46 / 0.64  # мСм/см
ECE_PER_ECW = 1.5  # соль в почве к соли в воде при промывке 15-20%, ФАО-29
WELL_UV = (16.6, 7.0)  # скважина: место примерное, во дворе за домом
KC_GARDEN = 1.05
DRIP_EFF = 0.90
ROW, IN_ROW, HEADLAND, ROWS, FIELD_ZONES = 0.75, 0.30, 1.0, 36, 4
TUBER_KG, KG_PER_PLANT = 0.060, (0.55, 0.90)
EMITTER_LPH = 1.38  # капельница при 1 бар
FIELD_EMIT, BED_EMIT = 0.30, 0.20
BED_W, BED_L, PATH_W, BED_GAP, TECH_L = 1.2, 4.2, 0.7, 0.5, 5.6
BED_LINES = 3
TANKS = 2  # по 1000 л, греют воду для огорода
PIPE_ID = 0.028  # ПНД 32 мм


def to_m(px):
    return [(x * M_PER_PX, y * M_PER_PX) for x, y in px]


def fit(px, area):
    p = Polygon(to_m(px))
    k = math.sqrt(area / p.area)
    return sh_scale(p, k, k, origin="centroid")


def head_loss(q_m3h, length, d=PIPE_ID, c=150):
    """Потери напора по Хазену-Вильямсу, м."""
    q = q_m3h / 3600
    return 10.67 * length * q**1.852 / (c**1.852 * d**4.87)


def salt_yield(salt, ecw):
    """Доля урожая по Маасу-Хоффману: порог и потери в % на каждый 1 мСм/см выше него."""
    threshold, slope = salt
    return max(0.0, min(1.0, 1 - slope / 100 * max(0.0, ECE_PER_ECW * ecw - threshold)))


def kc_potato(day):
    a, b, c, d = STAGES
    if day < 0 or day > sum(STAGES):
        return 0.0
    if day <= a:
        return KC["ini"]
    if day <= a + b:
        return KC["ini"] + (KC["mid"] - KC["ini"]) * (day - a) / b
    if day <= a + b + c:
        return KC["mid"]
    return KC["mid"] + (KC["end"] - KC["mid"]) * (day - a - b - c) / d


def build():
    field, mini = fit(FIELD_PX, FIELD_M2), fit(MINI_PX, MINI_M2)
    ox, oy = field.centroid.coords[0]
    field, mini = translate(field, -ox, -oy), translate(mini, -ox, -oy)
    F = list(field.exterior.coords)[:4]
    M = list(mini.exterior.coords)[:4]

    # --- Огород: ось от улицы к полю, v вправо (к дому) ---
    s = ((M[0][0] + M[1][0]) / 2, (M[0][1] + M[1][1]) / 2)
    e = ((M[2][0] + M[3][0]) / 2, (M[2][1] + M[3][1]) / 2)
    L = math.dist(s, e)
    u = ((e[0] - s[0]) / L, (e[1] - s[1]) / L)
    v = (u[1], -u[0])
    if v[0] < 0:
        v = (-v[0], -v[1])

    def at(uu, vv):
        return (s[0] + u[0] * uu + v[0] * vv, s[1] + u[1] * uu + v[1] * vv)

    def rect(uu, vv, lu, lv):
        return Polygon([at(uu + a * lu / 2, vv + b * lv / 2)
                        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])

    pitch = BED_W + PATH_W
    house = rect(10.6, 9.7, 8.8, 9.8)  # дом условно, для масштаба
    assert not house.intersects(mini)
    beds, inside = [], mini.buffer(-0.15)
    for i, crop in enumerate(BEDS):
        zone, k = divmod(i, 4)  # зона 1 у дома, 2 в середине, 3 у дальнего забора
        uu = TECH_L + BED_L / 2 + k * (BED_L + BED_GAP)
        vv = (1 - zone) * pitch
        poly = rect(uu, vv, BED_L, BED_W)
        assert inside.contains(poly), f"грядка {crop['name']} выходит за участок"
        beds.append(dict(crop, zone=zone + 1, u=uu, v=vv, c=at(uu, vv)))
    lat = 4 * BED_L + 3 * BED_GAP
    g_lines = [[at(TECH_L, (1 - z) * pitch + (j - 1) * 0.4),
                at(TECH_L + lat, (1 - z) * pitch + (j - 1) * 0.4), z + 1]
               for z in range(3) for j in range(BED_LINES)]

    # --- Поле: ряды от огорода вниз по уклону ---
    d1 = (F[3][0] - F[0][0], F[3][1] - F[0][1])
    d2 = (F[2][0] - F[1][0], F[2][1] - F[1][1])
    d = (d1[0] / math.hypot(*d1) + d2[0] / math.hypot(*d2),
         d1[1] / math.hypot(*d1) + d2[1] / math.hypot(*d2))
    d = (d[0] / math.hypot(*d), d[1] / math.hypot(*d))
    n = (d[1], -d[0])  # поперёк рядов, вправо
    if n[0] < 0:
        n = (-n[0], -n[1])
    proj = [p[0] * n[0] + p[1] * n[1] for p in F]
    mid = (sorted(proj)[0] + sorted(proj)[1] + sorted(proj)[2] + sorted(proj)[3]) / 4
    rows = []
    for i in range(ROWS):
        t = mid + (i - (ROWS - 1) / 2) * ROW
        a, b = (n[0] * t - d[0] * 60, n[1] * t - d[1] * 60), (n[0] * t + d[0] * 60, n[1] * t + d[1] * 60)
        seg = LineString([a, b]).intersection(field)
        p, q = sorted(seg.coords, key=lambda c: c[0] * d[0] + c[1] * d[1])
        p = (p[0] + d[0] * HEADLAND, p[1] + d[1] * HEADLAND)
        q = (q[0] - d[0] * HEADLAND, q[1] - d[1] * HEADLAND)
        assert field.buffer(-0.3).contains(LineString([p, q])), f"ряд {i + 1} выходит за поле"
        rows.append([p, q, i * FIELD_ZONES // ROWS + 1])
    row_len = [math.dist(p, q) for p, q, _ in rows]
    plants = sum(int(x / IN_ROW) + 1 for x in row_len)
    crop_m2 = sum(row_len) * ROW
    bed_m2 = len(beds) * BED_L * BED_W

    # --- Полив ---
    f_flow = [sum(l for l, r in zip(row_len, rows) if r[2] == z) / FIELD_EMIT * EMITTER_LPH
              for z in range(1, FIELD_ZONES + 1)]
    f_area = [sum(l for l, r in zip(row_len, rows) if r[2] == z) * ROW for z in range(1, FIELD_ZONES + 1)]
    g_flow = BED_LINES * lat / BED_EMIT * EMITTER_LPH
    season, total = [], [0.0, 0.0]
    day, gross = SEASON[0], DRIP_EFF * (1 - LEACH) * 1000
    while day <= SEASON[1]:
        eto, n_day = ETO[day.month], (day - PLANT_DAY).days
        pot = kc_potato(n_day) * eto
        gar = KC_GARDEN * min(1, 0.4 + max(0, n_day) / 75) * eto if n_day >= -5 else 0
        season.append(dict(d=day.isoformat(), pot=pot * crop_m2 / gross, gar=gar * bed_m2 / gross))
        # Дождь учитываем только в сумме за сезон: в сухую неделю его не будет
        total[0] += max(0, pot - RAIN[day.month]) * crop_m2 / gross
        total[1] += max(0, gar - RAIN[day.month]) * bed_m2 / gross
        day += timedelta(1)
    peak_p, peak_g = max(r["pot"] for r in season), max(r["gar"] for r in season)
    f_min = [peak_p * a / crop_m2 * 1000 / q * 60 for a, q in zip(f_area, f_flow)]
    g_min = peak_g / 3 * 1000 / g_flow * 60

    # --- Узлы и трубы ---
    # Со стороны дома баки весь день на солнце, под деревьями они теряли до 40% тепла
    tanks = [dict(c=at(1.6 + i * 1.3, 2.7), l=1.0, w=1.2) for i in range(TANKS)]
    node_a = at(4.6, -0.55)
    for i, t in enumerate(tanks):
        assert mini.contains(rect(1.6 + i * 1.3, 2.7, t["l"], t["w"])), "бак за границей"
    well = at(*WELL_UV)
    well_line = [well, at(WELL_UV[0], 2.95), at(5.35, 2.95), at(5.35, 0.75), node_a]
    well_len = sum(math.dist(a, b) for a, b in zip(well_line, well_line[1:]))
    top = [(p[0] - d[0] * 0.45, p[1] - d[1] * 0.45) for p, _, _ in rows]
    node_b = ((top[17][0] + top[18][0]) / 2 - d[0] * 0.25, (top[17][1] + top[18][1]) / 2 - d[1] * 0.25)
    side = -(1.5 * BED_W + PATH_W) - 0.25
    main = [node_a, at(5.25, -0.55), at(5.25, side), at(L + 0.3, side), node_b]
    main_len = sum(math.dist(a, b) for a, b in zip(main, main[1:]))
    feeders = []
    for z in range(FIELD_ZONES):
        i0, i1 = z * 9, z * 9 + 8
        near = min((i0, i1), key=lambda i: math.dist(top[i], node_b))
        feeders.append(dict(zone=z + 1, pts=[node_b, top[near]], head=[top[i0], top[i1]]))
    feed_len = sum(math.dist(*f["pts"]) + math.dist(*f["head"]) for f in feeders)
    q = max(f_flow) / 1000
    far = math.dist(*feeders[0]["pts"]) + math.dist(*feeders[0]["head"])
    losses = dict(emitter=10.0, filter=3.0, valve=2.0, regulator=3.0,
                  main=round(head_loss(q, well_len + main_len + far) * 1.15, 2))
    head = sum(losses.values())

    tape_f, tape_g = sum(row_len), 3 * BED_LINES * lat
    out = dict(
        north=NORTH_DEG,
        field=dict(poly=F, area=FIELD_M2, perim=field.length, rows=rows, zones=FIELD_ZONES,
                   plants=plants, crop_m2=crop_m2, tape=tape_f, seed_kg=plants * TUBER_KG,
                   harvest_t=[plants * k / 1000 for k in KG_PER_PLANT], salt=POTATO_SALT,
                   row_len=[min(row_len), max(row_len)], row=ROW, in_row=IN_ROW),
        mini=dict(poly=M, area=MINI_M2, perim=mini.length, beds=beds, lines=g_lines,
                  bed=[BED_L, BED_W], bed_m2=bed_m2, tape=tape_g, u=u, v=v, len=L,
                  width=[math.dist(M[0], M[1]), math.dist(M[2], M[3])]),
        gap=mini.distance(field),
        house=list(house.exterior.coords)[:4],
        z=dict(drop=DROP, origin=s, dir=u,
               length=max((p[0] - s[0]) * u[0] + (p[1] - s[1]) * u[1] for p in F)),
        tanks=tanks, node_a=node_a, node_b=node_b, main=main, well=well, well_line=well_line, feeders=feeders,
        water=dict(season=season, peak_pot=peak_p, peak_gar=peak_g, total=total,
                   flow=[g_flow] * 3 + f_flow, minutes=[g_min] * 3 + f_min, tank=TANKS,
                   head=head, losses=losses, q=q, ec=EC_WATER, ece=ECE_PER_ECW, leach=LEACH,
                   main_len=main_len, pipe=main_len + feed_len + well_len),
        plant_day=PLANT_DAY.isoformat(), stages=STAGES,
    )
    return out


def checks(D):
    """Сверка модели с замерами: периметр не участвовал в подгонке, поэтому он проверочный."""
    for name, got, want in (("поле", D["field"]["perim"], FIELD_PERIM), ("огород", D["mini"]["perim"], MINI_PERIM)):
        err = abs(got - want) / want
        print(f"периметр {name}: {got:.2f} м, Google Earth {want} м, расхождение {err:.1%}")
        assert err < 0.01


def rnd(o, k=3):
    if isinstance(o, float):
        return round(o, k)
    if isinstance(o, dict):
        return {a: rnd(b, k) for a, b in o.items()}
    if isinstance(o, (list, tuple)):
        return [rnd(b, k) for b in o]
    return o


def quantities(D):
    f, m, w = D["field"], D["mini"], D["water"]
    return dict(
        tape30=f["tape"], tape20=m["tape"], starts=ROWS + 3 * BED_LINES, ends=ROWS + 3 * BED_LINES,
        pipe=w["pipe"], head=w["head"], q=w["q"], tubers=f["seed_kg"], zones=3 + FIELD_ZONES,
    )


def main():
    D = build()
    checks(D)
    Q = quantities(D)
    shop = [dict(g, items=[{k: x(Q) if callable(x) else x for k, x in it.items()} for it in g["items"]])
            for g in SHOP]
    D.update(shop=shop, seeds=SEEDS, steps=STEPS)
    D = rnd(D)
    (ROOT / "web/data.js").write_text(
        "// Создано tools/model.py, руками не править\nwindow.FARM = "
        + json.dumps(D, ensure_ascii=False, indent=None, separators=(",", ":")) + ";\n")

    w = D["water"]
    k = {}
    for key, top in (("pot", w["peak_pot"]), ("gar", w["peak_gar"])):
        for m in range(1, 13):
            v = [r[key] / top for r in w["season"] if int(r["d"][5:7]) == m and r[key] > 0]
            k[key, m] = sum(v) / len(v) if v else 0.0
    y = ["# Создано tools/model.py, руками не править.",
         "# Минуты полива в самый жаркий день (без запаса на промывку), расход зон (л/мин) и доля от пика по месяцам (январь-декабрь).",
         "substitutions:"]
    y += [f'  z{i + 1}_min: "{round(x * (1 - LEACH))}"' for i, x in enumerate(w["minutes"])]
    y.append(f'  leach_pct: "{LEACH * 100:.0f}"')
    y += [f'  z{i + 1}_lpm: "{x / 60:.1f}"' for i, x in enumerate(w["flow"])]
    for key, name in (("gar", "garden"), ("pot", "potato")):
        y.append(f'  k_{name}: "' + ", ".join(f"{k[key, m]:.2f}f" for m in range(1, 13)) + '"')
    (ROOT / "firmware/zones.yaml").write_text("\n".join(y) + "\n")

    t = ["# Список покупок", "",
         "Создано `tools/model.py`. Цены - мой ориентир в юанях, на Pinduoduo не проверялись.",
         "Колонка «Запрос» копируется в поиск Pinduoduo.", ""]
    for g in shop:
        t += [f"## {g['title']}", "", g.get("note", ""), "", "| Что | Сколько | Запрос | На что смотреть | ≈ ¥ |", "|---|---|---|---|---|"]
        for it in g["items"]:
            cny = "–".join(map(str, it["cny"])) if it.get("cny") else "–"
            t.append(f"| {it['name']} | {it['qty']} | {it.get('q') or 'купить на месте'} | {it['look']} | {cny} |")
        t.append("")
    t += ["## Семена", "", "| Культура | Сколько | Запрос | Примечание |", "|---|---|---|---|"]
    t += [f"| {s['name']} | {s['qty']} | {s['q']} | {s['look']} |" for s in SEEDS]
    (ROOT / "docs/zakupka.md").write_text("\n".join(t) + "\n")

    lo = sum(it["cny"][0] for g in shop for it in g["items"] if it.get("cny"))
    hi = sum(it["cny"][1] for g in shop for it in g["items"] if it.get("cny"))
    f, m = D["field"], D["mini"]
    print(f"поле: {f['plants']} кустов, лента {f['tape']:.0f} м, ряды {f['row_len']}, клубни {f['seed_kg']:.0f} кг, урожай {f['harvest_t']} т")
    print(f"огород: {m['len']:.1f} м, ширина {m['width']}, грядки {m['bed_m2']:.1f} м2, лента {m['tape']:.0f} м, просвет до поля {D['gap']:.1f} м")
    print("вода:", {a: w[a] for a in ("peak_pot", "peak_gar", "total", "flow", "minutes", "head", "losses", "main_len", "pipe", "q")})
    print(f"соль: вода {w['ec']:.2f} мСм/см, картофель {salt_yield(f['salt'], w['ec']):.0%} урожая, за сезон на поле {w['total'][0] * w['ec'] * 0.64:.0f} кг")
    print(f"закупка в Китае: {lo}-{hi} юаней")


if __name__ == "__main__":
    main()
