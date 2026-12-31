"""Расчётная модель трёх участков: геометрия, полив, потребность в материалах.

Единственный источник чисел проекта. Запуск:  python3 tools/model.py
Пишет web/data.js (3D-сцена и страница), firmware/zones.yaml (минуты полива и
нормы расхода для контроллера), docs/zakupka.md (список покупок) и docs/rastenia.md.

Оси: x вправо, y вниз, как на экране телефона с картой; единица - метр.
Абсолютных координат здесь нет намеренно: репозиторий публичный.
"""
import json
import math
from datetime import date
from pathlib import Path

from shapely.affinity import scale as sh_scale
from shapely.geometry import LineString, Polygon, box
from shapely.affinity import rotate, translate

import numpy as np

import simulate
from catalog import BEDS, BUILD, MICRO, POTATO_SALT, SEED_ASK, SEEDS, SHOP, STEPS

ROOT = Path(__file__).resolve().parent.parent

# --- Замеры со скриншотов Google Earth --------------------------------------
# Форма снята с экрана, масштаб подогнан так, чтобы площадь совпала с Google Earth.
FIELD_M2, FIELD_PERIM = 828.39, 115.39
MINI_M2, MINI_PERIM = 182.20, 64.42
MICRO_M2, MICRO_PERIM = 51.98, 30.13
M_PER_PX = 0.0915576
FIELD_PX = [(466.4, 881.5), (758.3, 972.3), (679.3, 1271.3), (376.7, 1202.0)]
MINI_PX = [(537.8, 570.4), (632.0, 581.3), (555.8, 849.0), (490.5, 830.8)]
# Снят с другого снимка: он совмещён с первым по дому, дорожкам и деревьям
MICRO_PX = [(633.3, 592.5), (736.2, 614.6), (721.3, 671.8), (619.3, 648.6)]
NORTH_DEG = 159.0  # направление на север, по часовой от "вверх" на экране
DROP = 1.93  # перепад от улицы до дальнего края поля по Google Earth, м

# --- Допущения. Погода, тепло и вода растений - в simulate.py ---------------
PLANT_DAY = date(2027, 5, 15)
LEACH = 0.15  # доля воды сверх нормы, которая уносит соли ниже корней
# Солёность: ближайшая речная вода зимой, 1.46 г/л (бюллетень Казгидромета, 2026).
# Скважину ещё не мерили, поэтому это только отправная точка.
EC_WATER = 1.46 / 0.64  # мСм/см
WELL_UV = (16.6, 7.0)  # скважина: место примерное, во дворе за домом
HOSE_ID = 0.032  # шланг на поле, внутренний диаметр, м
# Удобрения под картофель, кг действующего вещества на гектар: N, P2O5, K2O
NPK = (120, 90, 120)
UREA_WEEKS = 8  # недель подкормки через шланг
ROW, IN_ROW, HEADLAND, ROWS, FIELD_ZONES = 0.75, 0.30, 1.0, 36, 4
TUBER_KG, KG_PER_PLANT = 0.060, (0.55, 0.90)
EMITTER_LPH = 1.38  # капельница при 1 бар
FIELD_EMIT, BED_EMIT = 0.30, 0.20
BED_W, BED_L, PATH_W, BED_GAP, TECH_L = 1.2, 4.2, 0.7, 0.5, 5.6
BED_LINES = 3
# Микро ферма: ряды вдоль стены дома; между половинами грядки разрыв, у стены метр сухой земли
M_ROWS, M_HALF, M_BED_W, M_PITCH, M_GAP, M_U0, M_V0 = 3, 4.0, 1.0, 1.6, 0.3, 1.05, 5.45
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


def lateral(rise, h0=10.0, bump=0.0, length=28.0):
    """Вода вдоль ряда: напор в начале h0 (м), подъём к концу rise, бугры высотой bump.
    Возвращает расход каждой капельницы относительно среднего, самый слабый и самый сильный."""
    n = int(length / FIELD_EMIT)
    q = np.ones(n) * EMITTER_LPH
    x = np.arange(n) * FIELD_EMIT
    z = rise * x / length + bump * np.sin(2 * np.pi * x / 9)
    for _ in range(12):
        run = np.cumsum(q[::-1])[::-1] / 1000
        loss = np.cumsum([head_loss(v, FIELD_EMIT, 0.0159) for v in run])
        q = EMITTER_LPH * np.sqrt(np.maximum(0.1, h0 - z - loss) / 10)
    return float(q.min() / q.mean()), float(q.max() / q.mean())


def fertilizer(crop_m2, bed_m2):
    """Минеральное питание без навоза и без хлора. Фосфор и калий сухими в землю: в жёсткой
    воде они выпадают в осадок и забивают капельницы. Через шланг идёт только карбамид."""
    n, p, k = (x * crop_m2 / 10000 for x in NPK)
    amm, pot, sa = p / 0.52, k / 0.50, 15.0
    urea = (n - amm * 0.12 - sa * 0.21) / 0.46
    g = bed_m2 / 1000  # грамм на м² -> кг
    return dict(
        npk=[n, p, k], weeks=UREA_WEEKS, urea_zone=urea / UREA_WEEKS / FIELD_ZONES * 1000, urea_tank=26 * g / 10 * 1000,
        rows=[
            dict(name="Аммофос 12:52", field=amm, garden=20 * g, when="поле: в гребень при посадке. Огород: под перекопку в мае", q="磷酸一铵 农用 颗粒 5斤", kzt=(240, 350)),
            dict(name="Сульфат калия 50%", field=pot, garden=35 * g, when="поле: половина при посадке, половина при втором окучивании. Огород: под перекопку", q="硫酸钾 农用 无氯 钾肥 5斤", kzt=(330, 1000)),
            dict(name="Сульфат аммония 21%", field=sa, garden=0.0, when="поле: при первом окучивании, когда ботва 15 см", q=None, kzt=(130, 210)),
            dict(name="Карбамид 46%", field=urea, garden=26 * g, when=f"через воду: поле {UREA_WEEKS} недель с 10 июня, огород 10 недель", q="尿素 农用 46% 5斤", kzt=(190, 600)),
        ])


def build():
    field, mini, micro = fit(FIELD_PX, FIELD_M2), fit(MINI_PX, MINI_M2), fit(MICRO_PX, MICRO_M2)
    ox, oy = field.centroid.coords[0]
    field, mini, micro = (translate(x, -ox, -oy) for x in (field, mini, micro))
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

    # --- Микро ферма между улицей и домом ---
    assert not micro.intersects(mini) and not micro.intersects(house)
    m_beds, m_in, m_len = [], micro.buffer(-0.15), 2 * M_HALF + M_GAP
    for crop in MICRO:
        uu, vv = M_U0 + crop["row"] * M_PITCH, M_V0 + M_HALF / 2 + crop["half"] * (M_HALF + M_GAP)
        assert m_in.contains(rect(uu, vv, M_BED_W, M_HALF)), f"микро ферма: {crop['name']} выходит за участок"
        m_beds.append(dict(crop, u=uu, v=vv, c=at(uu, vv)))
    m_lines = [[at(M_U0 + k * M_PITCH + (j - 1) * 0.33, M_V0), at(M_U0 + k * M_PITCH + (j - 1) * 0.33, M_V0 + m_len), k + 1]
               for k in range(M_ROWS) for j in range(BED_LINES)]
    micro_m2 = M_ROWS * 2 * M_HALF * M_BED_W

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
    # Воду по дням даёт симулятор: 400 вариантов сезона 2027 года
    m_flow = M_ROWS * BED_LINES * m_len / BED_EMIT * EMITTER_LPH
    sim, pot, gar, mic = simulate.run(LEACH, EC_WATER, crop_m2, [(b["sim"], BED_L * BED_W) for b in beds], [(b["sim"], M_HALF * M_BED_W) for b in MICRO])
    week = lambda u: np.stack([u[max(0, i - 3):i + 4].mean(0) for i in range(len(u))])  # noqa: E731
    wp, wg, wm = week(pot), week(gar), week(mic)
    peak_p, peak_g, peak_m = (float(np.percentile(x.max(0), 90)) for x in (wp, wg, wm))  # жаркая неделя раз в 10 лет
    days = [(simulate.D0 + simulate.timedelta(i)) for i in range(simulate.DAYS)]
    season = [dict(d=d.isoformat(), pot=float(a), gar=float(b), mic=float(c)) for d, a, b, c in zip(days, wp.mean(1), wg.mean(1), wm.mean(1))]
    share = {}
    for key, x, top in (("pot", wp, peak_p), ("gar", wg, peak_g), ("mic", wm, peak_m)):
        for m in range(1, 13):
            i = [j for j, d in enumerate(days) if d.month == m]
            part = float(np.percentile(x[i].max(0), 75)) / top if i else 0.0
            share[key, m] = min(1.0, part) if part > 0.03 else 0.0
    # В сентябре на грядках ещё стоят перец, свёкла, морковь, баклажан и тыква, а земля теряет около 40% от июльского.
    # Лишнего не польёт: мокрую грядку контроллер пропускает по датчику.
    for key in ("gar", "mic"):
        share[key, 9] = max(share[key, 9], 0.4)
    total = [float(x.sum(0).mean()) for x in (pot, gar, mic)]
    f_min = [peak_p * a / crop_m2 * 1000 / q * 60 for a, q in zip(f_area, f_flow)]
    g_min, m_min = peak_g / 3 * 1000 / g_flow * 60, peak_m * 1000 / m_flow * 60

    # --- Узлы и трубы ---
    # Со стороны дома баки весь день на солнце, под деревьями они теряли до 40% тепла
    tanks = [dict(c=at(1.6 + i * 1.3, 2.7), l=1.0, w=1.2) for i in range(TANKS)]
    node_a = at(4.6, -0.55)
    # Труба от четвёртого клапана к микро ферме: вдоль забора и по торцам грядок
    m_head = [at(M_U0 - 0.33, 5.15), at(M_U0 + (M_ROWS - 1) * M_PITCH + 0.33, 5.15)]
    m_feed = [node_a, at(3.75, -0.2), at(3.75, 5.15)]
    for i, t in enumerate(tanks):
        assert mini.contains(rect(1.6 + i * 1.3, 2.7, t["l"], t["w"])), "бак за границей"
    # Две независимые линии от скважины: шланг на поле и шланг в баки
    well, node_w = at(*WELL_UV), at(WELL_UV[0] - 0.75, WELL_UV[1])
    tank_line = [node_w, at(WELL_UV[0] - 0.75, 4.4), at(2.9, 4.4), at(2.9, 3.35)]
    top = [(p[0] - d[0] * 0.45, p[1] - d[1] * 0.45) for p, _, _ in rows]
    node_b = ((top[17][0] + top[18][0]) / 2 - d[0] * 0.25, (top[17][1] + top[18][1]) / 2 - d[1] * 0.25)
    hose = [node_w, node_b]
    assert not LineString(hose).intersects(mini) and not LineString(tank_line[:-2]).intersects(mini), "шланг идёт через грядки"
    hose_len, tank_len = (sum(math.dist(a, b) for a, b in zip(x, x[1:])) for x in (hose, tank_line))
    feeders = []
    for z in range(FIELD_ZONES):
        i0, i1 = z * 9, z * 9 + 8
        near = min((i0, i1), key=lambda i: math.dist(top[i], node_b))
        feeders.append(dict(zone=z + 1, pts=[node_b, top[near]], head=[top[i0], top[i1]]))
    feed_len = sum(math.dist(*f["pts"]) + math.dist(*f["head"]) for f in feeders)
    q = max(f_flow) / 1000
    far = math.dist(*feeders[0]["pts"]) + math.dist(*feeders[0]["head"])
    # Напор у скважины, м: первый регулятор держит 2,5 бар, перед ним фильтр и сам регулятор.
    # Этих 25 м должно хватить на шланг, Вентури, второй регулятор, клапан и 1 бар в ленте.
    losses = dict(setting=25.0, filter=3.0, regulator=4.0)
    behind = dict(hose=(head_loss(q, hose_len, HOSE_ID) + head_loss(q, far)) * 1.15, venturi=6.0, regulator=4.0, valve=2.0, tape=10.0)
    assert sum(behind.values()) < losses["setting"], behind
    head = sum(losses.values())
    m_pipe = sum(math.dist(a, b) for a, b in zip(m_feed, m_feed[1:])) + math.dist(*m_head)
    # Маленькому насосу хватает 1,2 бар: потери в трубе до микро фермы и в клапане плюс 1 бар в ленте
    m_loss = head_loss(m_flow / 1000, m_pipe) * 1.15
    assert m_loss < 1.0, m_loss
    # Кабель датчиков: от щита по грядкам, от щита к двум датчикам в поле, от щита к бакам двумя нитками.
    # Сверху: четыре спуска со щита по 1,5 м, от огорода к микро ферме, заход к шести датчикам по 1 м, 3 м к датчику под плёнкой, запас 10%
    shield = at(15.1, 7.0)
    way = lambda *p: sum(math.dist(a, b) for a, b in zip(p, p[1:]))  # noqa: E731
    in_bed = [at(beds[k]["u"] - 1.75, beds[k]["v"]) for k in (2, 6, 10)] + [at(M_U0 + M_PITCH, M_V0 + 0.8)]
    in_row = [[a + (b - a) * 0.42 for a, b in zip(*rows[k][:2])] for k in (9, 27)]
    bus = 1.1 * (way(shield, *in_bed) + way(shield, node_b, *in_row) + 2 * way(shield, at(2.9, 4.4), at(2.9, 3.35)) + 15)
    # Чем тоньше шланг, тем больше напора он съедает: метры на всей длине до поля
    hoses = [[d, round(head_loss(q, hose_len, d / 1000) * 1.15, 1)] for d in (16, 19, 25, 32)]
    even = [[b, *lateral(-DROP * 28 / 60, bump=b)] for b in (0.0, 0.5, 1.0, 2.0)]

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
        micro=dict(poly=list(micro.exterior.coords)[:4], area=MICRO_M2, perim=micro.length, beds=m_beds, lines=m_lines, bed=[M_HALF, M_BED_W], bed_m2=micro_m2,
                   tape=M_ROWS * BED_LINES * m_len, feed=m_feed, head=m_head, probe=in_bed[3], pipe=m_pipe, loss=m_loss, flow=m_flow, min=m_min, peak=peak_m),
        gap=mini.distance(field),
        house=list(house.exterior.coords)[:4],
        z=dict(drop=DROP, origin=s, dir=u,
               length=max((p[0] - s[0]) * u[0] + (p[1] - s[1]) * u[1] for p in F)),
        tanks=tanks, node_a=node_a, node_b=node_b, node_w=node_w, hose=hose, well=well, tank_line=tank_line, feeders=feeders,
        water=dict(season=season, peak_pot=peak_p, peak_gar=peak_g, total=total,
                   flow=[g_flow] * 3 + f_flow, minutes=[g_min] * 3 + f_min, tank=TANKS,
                   head=head, losses=losses, q=q, ec=EC_WATER, leach=LEACH, share=share,
                   hose_len=hose_len, tank_len=tank_len, pipe=feed_len, bus=bus, hoses=hoses, even=even),
        plant_day=PLANT_DAY.isoformat(), fert=fertilizer(crop_m2, bed_m2 + micro_m2),
        sim=sim,
    )
    return out


def checks(D):
    """Сверка модели с замерами: периметр не участвовал в подгонке, поэтому он проверочный."""
    for name, got, want in (("поле", D["field"]["perim"], FIELD_PERIM), ("огород", D["mini"]["perim"], MINI_PERIM), ("микро ферма", D["micro"]["perim"], MICRO_PERIM)):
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
    f, m, c, w = D["field"], D["mini"], D["micro"], D["water"]
    return dict(
        tape30=f["tape"], tape20=m["tape"] + c["tape"], starts=ROWS + (3 + M_ROWS) * BED_LINES, ends=ROWS + (3 + M_ROWS) * BED_LINES,
        pipe=w["pipe"] + c["pipe"] + 25, hose=w["hose_len"], tank_hose=w["tank_len"], bus=w["bus"], head=w["head"], q=w["q"], tubers=f["seed_kg"], zones=4 + FIELD_ZONES, fert=D["fert"],
    )


def deg(x):
    """Градусы без «минус нуля»."""
    return "0" if round(x) == 0 else f"{x:.0f}".replace("-", "−")


def main():
    D = build()
    checks(D)
    Q = quantities(D)
    def item(it):
        it = {k: x(Q) if callable(x) else x for k, x in it.items()}
        if isinstance(it.get("q"), str):
            it["q"] = [it["q"]]
        return it

    fert_kg = sum(math.ceil(r["field"] + r["garden"]) for r in Q["fert"]["rows"])
    shop = [dict(g, note=(g.get("note") or "").replace("{FERT}", f"{fert_kg:.0f}"), items=[item(it) for it in g["items"]]) for g in SHOP]
    seeds = [item(it) for it in SEEDS]
    every = [it for g in shop for it in g["items"]]
    D["budget"] = dict(cny=[sum(it["cny"][i] for it in every if it.get("cny")) for i in (0, 1)], kg=sum(it.get("w", 0) for it in every),
                       home=[sum(it["kzt"][i] for it in every if it.get("kzt")) for i in (0, 1)], rate=67.9, usd=457, cargo=[1.5, 3.2])
    share = D["water"].pop("share")
    D.update(shop=shop, seeds=seeds, seed_ask=SEED_ASK, steps=STEPS, build=BUILD)
    D = rnd(D)
    (ROOT / "web/data.js").write_text(
        "// Создано tools/model.py, руками не править\nwindow.FARM = "
        + json.dumps(D, ensure_ascii=False, indent=None, separators=(",", ":")) + ";\n")

    w = D["water"]
    y = ["# Создано tools/model.py, руками не править.",
         "# Минуты полива в самую жаркую неделю (без запаса на промывку), расход зон (л/мин) и доля от неё по месяцам (январь-декабрь).",
         "substitutions:"]
    y += [f'  z{i + 1}_min: "{round(x * (1 - LEACH))}"' for i, x in enumerate(w["minutes"])]
    y.append(f'  micro_min: "{round(D["micro"]["min"] * (1 - LEACH))}"')
    y.append(f'  leach_pct: "{LEACH * 100:.0f}"')
    y += [f'  z{i + 1}_lpm: "{x / 60:.1f}"' for i, x in enumerate(w["flow"])]
    y.append(f'  micro_lpm: "{D["micro"]["flow"] / 60:.1f}"')
    for key, name in (("gar", "garden"), ("mic", "micro"), ("pot", "potato")):
        y.append(f'  k_{name}: "' + ", ".join(f"{share[key, m]:.2f}f" for m in range(1, 13)) + '"')
    (ROOT / "firmware/zones.yaml").write_text("\n".join(y) + "\n")

    pic = lambda it: f'<img src="../web/goods/{it["id"]}.webp" width="88" alt="">'  # noqa: E731
    query = lambda it: "<br>".join(f"`{x}`" for x in it["q"]) if it.get("q") else "купить на месте"  # noqa: E731
    t = ["# Список покупок", "",
         "Создано `tools/model.py`. Цены – мой ориентир в юанях, на Pinduoduo не проверялись. Картинки – рисунки товара, а не фото продавца.",
         "Колонка «Запрос» копируется в поиск Pinduoduo. Удобнее с телефона: на сайте у каждого товара есть кнопка «Копировать» и отметка «Куплено».", ""]
    for g in shop:
        t += [f"## {g['title']}", "", *([g["note"], ""] if g.get("note") else []), "| | Что | Сколько | Запрос | На что смотреть | ≈ ¥ | ≈ кг |", "|---|---|---|---|---|---|---|"]
        for it in g["items"]:
            cny = "–".join(map(str, it["cny"])) if it.get("cny") else "–"
            t.append(f"| {pic(it)} | {it['name']} | {it['qty']} | {query(it)} | {it['look']} | {cny} | {it.get('w', '–')} |")
        t.append("")
    t += ["## Семена", "", "Берите продавца с фитосанитарным сертификатом (植物检疫证书): без него посылку могут задержать. Заказывайте отдельно от деталей.", "", "| | Культура | Сколько | Запрос | Примечание |", "|---|---|---|---|---|"]
    t += [f"| {pic(s)} | {s['name']} | {s['qty']} | {query(s)} | {s['look']} |" for s in seeds]
    t += ["", "## Вопросы продавцу", "", "Скопируйте вопрос в чат магазина до оплаты.", "", "| Товар | Вопрос | Перевод |", "|---|---|---|"]
    t += [f"| {it['name']} | {it['ask'][0]} | {it['ask'][1]} |" for it in every if it.get("ask")]
    t.append(f"| Все семена | {SEED_ASK[0]} | {SEED_ASK[1]} |")
    (ROOT / "docs/zakupka.md").write_text("\n".join(t) + "\n")

    lo, hi = D["budget"]["cny"]
    f, m, sim = D["field"], D["mini"], D["sim"]
    dm = lambda s: f"{int(s[8:])}.{s[5:7]}"  # noqa: E731
    months = {4: "апрель", 5: "май", 6: "июнь", 7: "июль", 8: "август", 9: "сентябрь"}
    t = ["# Прогноз на сезон 2027 года", "",
         f"Создано `tools/model.py`. Это вероятности по {sim['years']} вариантам сезона, а не погода на конкретный день: точного прогноза на лето не существует.", "",
         f"Основа – климатические нормы Караганды плюс {sim['warm']} °C. Казгидромет даёт для области потепление 0,21 °C за 10 лет, а 2023 и 2024 годы были примерно на 2 °C теплее нормы. "
         "Зимой 2026–27 идёт сильный Эль-Ниньо (NOAA, 10 декабря 2026), к лету он затухает, поэтому в апреле и мае заложено на 10% больше дождя.", "",
         f"- Последний весенний заморозок: обычно около {dm(sim['last'])}, в одном сезоне из десяти позже {dm(sim['last90'])}.",
         f"- Первый осенний: обычно около {dm(sim['first'])}, в одном сезоне из десяти раньше {dm(sim['first10'])}.",
         f"- Дней с +30 °C и выше, пока растут клубни: {sim['potato']['hot'][1]:.0f} (от {sim['potato']['hot'][0]:.0f} до {sim['potato']['hot'][2]:.0f}).",
         f"- Самый длинный период без заметного дождя: {sim['potato']['dry'][1]:.0f} дней (от {sim['potato']['dry'][0]:.0f} до {sim['potato']['dry'][2]:.0f}).", "",
         "| Десятидневка | Днём, °C | Ночью, °C | Самая холодная ночь | Заморозок | Дождь, мм | Земля 10 см, °C |", "|---|---|---|---|---|---|---|"]
    for x in sim["decades"]:
        t.append(f"| {months[x['m']]}, {('1–10', '11–20', '21 и позже')[x['k']]} | {deg(x['day'][0])}…{deg(x['day'][2])} | {deg(x['night'][0])}…{deg(x['night'][2])} | {deg(x['cold'])} | {int(x['frost'] * 100 + 0.5)}% | {x['rain'][1]:.0f} ({x['rain'][0]:.0f}–{x['rain'][2]:.0f}) | {x['soil']:.0f} |")
    t += ["", "Диапазон охватывает 8 сезонов из 10.", "", "## Проверка модели", "", "Средние по 400 сезонам без поправки 2027 года против норм, °C и мм. "
          f"Без заморозков в среднем {sim['norm']:.0f} дней, по справочникам 111.", "",
          "| Месяц | Норма | Модель | Ночь, норма | Ночь, модель | Дождь, норма | Дождь, модель |", "|---|---|---|---|---|---|---|"]
    t += [f"| {months[x[0]]} | {x[1]:.1f} | {x[2]:.1f} | {x[3]:.1f} | {x[4]:.1f} | {x[5]:.0f} | {x[6]:.0f} |" for x in sim["proof"]]
    (ROOT / "docs/prognoz-2027.md").write_text("\n".join(t) + "\n")

    t = ["# Растения в симуляции", "", f"Создано `tools/model.py`. {sim['years']} вариантов сезона 2027 года, вода {w['ec']:.1f} мСм/см, пятый год полива.",
         "Удачный сезон – урожай не меньше 60% от лучшего.", "",
         "| Растение | Когда сажать | Урожай, кг/м² | Доля от лучшего | Удачных сезонов из 10 | Вызреет полностью | Воды, мм | Урожай собран к |", "|---|---|---|---|---|---|---|---|"]
    for c in sorted(sim["crops"], key=lambda c: -simulate.yields(c, w["ec"])[0]):
        a, b = simulate.yields(c, w["ec"])
        t.append(f"| {c['name']} | {dm(c['when'][0])}–{dm(c['when'][1])} | {c['kg'] * a:.1f} | {a:.0%} | {b * 10:.0f} | {c['ripe']:.0%} | {c['mm']:.0f} | {dm(c['end'])} |")
    t += ["", "Суммы тепла и урожай – справочные оценки. Сравнивать растения между собой по таблице можно, обещать килограммы – нет."]
    (ROOT / "docs/rastenia.md").write_text("\n".join(t) + "\n")

    print(f"поле: {f['plants']} кустов, лента {f['tape']:.0f} м, ряды {f['row_len']}, клубни {f['seed_kg']:.0f} кг, урожай на пресной воде {f['harvest_t']} т")
    print(f"огород: {m['len']:.1f} м, ширина {m['width']}, грядки {m['bed_m2']:.1f} м2, лента {m['tape']:.0f} м, просвет до поля {D['gap']:.1f} м")
    c = D["micro"]
    print("микро ферма:", {a: c[a] for a in ("perim", "bed_m2", "tape", "flow", "min", "peak", "pipe", "loss")})
    print("вода:", {a: w[a] for a in ("peak_pot", "peak_gar", "total", "flow", "minutes", "head", "losses", "hose_len", "tank_len", "pipe", "bus", "hoses", "even")})
    print("удобрения:", {r["name"]: (round(r["field"], 1), round(r["garden"], 1)) for r in D["fert"]["rows"]}, "карбамид на зону, г/нед", round(D["fert"]["urea_zone"]), "в баки", round(D["fert"]["urea_tank"]))
    print("посылки:", round(sum(it.get("w", 0) for g in shop for it in g["items"]), 1), "кг")
    print(f"закупка в Китае: {lo}-{hi} юаней")


if __name__ == "__main__":
    main()
