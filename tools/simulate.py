#!/usr/bin/env python3
"""Сезон 2027 года в 400 вариантах погоды: рост, вода, соль и тепло по дням.

Точной погоды на каждый день вперёд на полгода не знает никто. Поэтому берутся нормы
Караганды, сдвигаются на поправку 2027 года, а случайные отклонения дают 400 возможных
сезонов. По ним считаются вероятности и сроки посадки. Числа по растениям (сумма тепла,
урожай) - справочные оценки, а не опыты на этом участке.
"""
from datetime import date, timedelta

import numpy as np

YEARS = 400
D0 = date(2027, 4, 15)
DAYS = 169  # до 30 сентября
# Норма на середину месяца, апрель-октябрь: средняя и минимальная температура, °C; дождь, мм/мес
T_MEAN = {4: 5.9, 5: 13.3, 6: 19.0, 7: 20.4, 8: 18.3, 9: 11.9, 10: 3.9}
T_MIN = {4: 0.5, 5: 6.0, 6: 11.0, 7: 13.0, 8: 10.0, 9: 5.0, 10: -1.0}
RAIN = {4: 22, 5: 36, 6: 36, 7: 41, 8: 28, 9: 22, 10: 28}
RA = {4: 31.5, 5: 38.3, 6: 41.8, 7: 40.5, 8: 33.7, 9: 24.6, 10: 15.5}  # солнце за атмосферой, 50° с.ш.
SD, RHO, WET = 3.6, 0.72, 0.27  # разброс и инерция температуры, доля дождливых дней
FROST_FREE = 111  # дней без заморозков, среднее по Караганде
SD_NIGHT = 3.25  # разброс ночных минимумов, подобран под эти 111 дней
# Поправка на 2027 год. Тренд области 0.21 °C за 10 лет, а 2023 и 2024 были на 2 °C теплее
# нормы 1991-2020 (Казгидромет): берём между ними. Сильный Эль-Ниньо зимой 2026-27 обычно
# прибавляет Казахстану осадков, к лету он затухает: +10% дождя только в апреле и мае.
WARM_2027 = 0.7
RAIN_2027 = {4: 1.1, 5: 1.1, 6: 1.0, 7: 1.0, 8: 1.0, 9: 1.0, 10: 1.0}
WELL_T = 8.0  # вода из скважины, °C: предположение, у глубоких скважин держится весь год
TANK_KG, TANK_SUN, TANK_SKIN = 2000, 3.2, 12.8  # два бака: масса воды, площадь под солнцем и вся, м²

FC, WP, SAT = 0.30, 0.14, 0.45  # средний суглинок, доли объёма
UPTAKE = np.array([0.4, 0.3, 0.2, 0.1])  # откуда корни берут воду, сверху вниз
SNOW = 70  # мм талой воды, которая впитается весной
SOIL_EC0 = 1.0  # солёность почвы на старте, мСм/см

# soil: при какой температуре земли сажать, °C; start: посев, посадка или высадка; base и gdd: порог тепла и суммы до первого и полного урожая
# salt: порог и потери в % (Маас и Граттан); kg: урожай с м² за удачный сезон на пресной воде
# frost: температура, при которой растение гибнет; film: под дугами с плёнкой; up: дней до всходов
C = lambda name, soil, start, base, gdd, salt, kg, frost=0.0, film=False, root=0.35, kc=(0.5, 1.05, 0.85), up=0: dict(  # noqa: E731
    name=name, soil=soil, start=start, base=base, gdd=gdd, salt=salt, kg=kg, frost=frost, film=film, root=root, kc=kc, up=up)
CROPS = [
    C("Картофель ранний", 8, (5, 15), 6, (850, 1180), (1.7, 12.0), 3.3, -1.0, root=0.45, kc=(0.5, 1.15, 0.75), up=20),
    C("Картофель поздний", 8, (5, 15), 6, (1150, 1650), (1.7, 12.0), 4.0, -1.0, root=0.45, kc=(0.5, 1.15, 0.75), up=20),
    C("Томат ранний, под дугами", 14, (6, 1), 10, (560, 950), (2.5, 9.9), 8.9, film=True, kc=(0.6, 1.15, 0.8)),
    C("Томат ранний, без дуг", 15, (6, 5), 10, (560, 950), (2.5, 9.9), 8.9, kc=(0.6, 1.15, 0.8)),
    C("Огурец, под дугами", 15, (6, 1), 10, (400, 900), (2.5, 13.0), 8.9, film=True, root=0.3),
    C("Перец, под дугами", 15, (6, 2), 10, (600, 1050), (1.5, 14.0), 3.6, film=True),
    C("Баклажан, под дугами", 15, (6, 2), 10, (680, 1200), (1.1, 6.9), 4.0, film=True),
    C("Капуста ранняя", 9, (5, 15), 5, (700, 1000), (1.8, 9.7), 7.9, -4.0),
    C("Брокколи", 9, (5, 15), 5, (650, 950), (2.8, 9.2), 2.0, -4.0),
    C("Горох", 6, (5, 7), 4.5, (650, 850), (3.4, 10.6), 1.0, -4.0),
    C("Фасоль", 14, (6, 20), 10, (430, 600), (1.0, 19.0), 1.5),
    C("Кабачок", 14, (6, 5), 8, (420, 950), (4.9, 10.5), 7.0),
    C("Тыква", 14, (6, 5), 10, (620, 900), (2.5, 13.0), 3.0),
    C("Кукуруза сахарная", 12, (5, 25), 10, (620, 760), (1.7, 12.0), 1.6, root=0.5),
    C("Салат, укроп, кинза", 6, (5, 7), 4, (420, 520), (1.3, 13.0), 2.4, -4.0, root=0.25),
    C("Редис", 6, (5, 7), 4, (330, 430), (1.2, 13.0), 2.0, -4.0, root=0.2),
    C("Морковь", 7, (5, 8), 5, (900, 1350), (1.0, 14.0), 4.0, -4.0),
    C("Свёкла", 9, (5, 17), 5, (850, 1250), (4.0, 9.0), 4.4, -3.0),
    C("Лук из севка", 6, (5, 7), 5, (750, 1050), (1.2, 16.0), 3.0, -4.0, root=0.25),
    C("Чеснок яровой", 4, (4, 28), 5, (850, 1200), (3.9, 14.3), 1.0, -6.0, root=0.25),
]


EC_SHOW = 2.3


def daily(table):
    """Месячные нормы -> плавный ход по дням."""
    x = [date(2027, m, 15).toordinal() for m in table]
    return np.interp(np.arange(DAYS) + D0.toordinal(), x, list(table.values()))


def weather(warm=0.0, rain_k=None, seed=7):
    r = np.random.RandomState(seed)
    e = np.zeros((DAYS, YEARS))
    e[0] = r.normal(size=YEARS)
    for d in range(1, DAYS):
        e[d] = RHO * e[d - 1] + np.sqrt(1 - RHO**2) * r.normal(size=YEARS)
    year = r.normal(0, 1.0, YEARS)  # тёплые и холодные годы
    t = daily(T_MEAN)[:, None] + warm + year + SD * e
    lo = daily(T_MIN)[:, None] + warm + year + SD * 0.75 * e + np.clip(r.normal(0, SD_NIGHT, (DAYS, YEARS)), -2 * SD_NIGHT, 2 * SD_NIGHT)
    wet = r.random_sample((DAYS, YEARS)) < WET
    rain = wet * r.exponential(1.0, (DAYS, YEARS)) * (daily(RAIN) / 30.5 / WET)[:, None]
    if rain_k:
        rain *= daily(rain_k)[:, None]
    span = 2 * (daily(T_MEAN) - daily(T_MIN))[:, None] * np.clip(1 + 0.05 * e, 0.8, 1.2)
    eto = np.maximum(0.3, 0.0023 * (t + 17.8) * np.sqrt(span) * (daily(RA) * 0.408)[:, None])
    sun = 0.16 * np.sqrt(span) * daily(RA)[:, None]  # МДж/м² за день
    soil = np.zeros_like(t)  # земля на глубине 10 см: сглаженный воздух, голая почва чуть теплее
    soil[0] = t[0] - 1
    for d in range(1, DAYS):
        soil[d] = soil[d - 1] + (t[d] + 1.0 - soil[d - 1]) / 6
    return dict(t=t, lo=lo, rain=rain, eto=eto, sun=sun, soil=soil)


def grow(c, w, start=None):
    """Тепло и заморозки: доля урожая и последний день роста в каждом сезоне."""
    s = (date(2027, *(start or c["start"])) - D0).days
    t = w["t"] + (3.0 if c["film"] else 0)  # плёнка: теплее днём, +3 °C ночью
    lo = w["lo"] + (3.0 if c["film"] else 0)
    heat = np.clip(t - c["base"], 0, 24)
    heat[:s] = 0
    kill = lo <= c["frost"]
    kill[: s + c["up"]] = False
    mid = (date(2027, 7, 10) - D0).days
    early = kill[:mid].any(0)  # весенний заморозок: пересадка или отрастание
    kill[:mid] = False
    end = np.where(kill.any(0), kill.argmax(0), DAYS - 1)
    acc = np.cumsum(heat, 0)
    got = acc[end, np.arange(YEARS)]
    a, b = c["gdd"]
    full = (acc >= b).argmax(0)
    end = np.where(got >= b, np.minimum(end, np.where(full > 0, full, DAYS - 1)), end)
    part = np.clip((got - a * 0.8) / (b - a * 0.8), 0, 1)
    return part * np.where(early, 0.85 if "Картофель" in c["name"] else 0.6, 1.0), s, end, acc


DOSE = 10.3  # мм в день: больше насос и клапаны не успеют


def water(c, w, grown, leach, years=1):
    """Вода и соль по дням, 4 слоя. Соль линейна по солёности воды: ведём отдельно
    часть от почвы (A) и часть на каждый 1 мСм/см воды (B)."""
    part, s, end, acc = grown
    z = c["root"] * 1000 / 4
    fc, sat = FC * z, SAT * z
    M = np.zeros((2, 4, YEARS))
    M[0] = SOIL_EC0 * sat
    cap = (FC - WP) * c["root"] * 1000
    out, day = [], np.zeros((3, DAYS, YEARS))  # по дням первого года: влага, соль, полив
    for y in range(years):
        W = np.full((4, YEARS), fc)
        use = np.zeros((DAYS, YEARS))
        ece = np.zeros((2, YEARS))
        n = np.zeros(YEARS)

        def soak(depth, conc):
            nonlocal M
            q = depth
            cs = np.zeros((2, YEARS))
            cs[1] = conc
            for i in range(4):
                M[:, i] += cs * q
                W[i] += q
                over = np.maximum(0, W[i] - fc)
                cs = M[:, i] / W[i]
                M[:, i] -= cs * over
                W[i] -= over
                q = over

        for d in range(DAYS):
            live = (d >= s) & (d <= end)
            f = np.clip(acc[d] / c["gdd"][1], 0, 1)
            k0, k1, k2 = c["kc"]
            kc = np.where(f < 0.15, k0, np.where(f < 0.45, k0 + (k1 - k0) * (f - 0.15) / 0.3, np.where(f < 0.8, k1, k1 + (k2 - k1) * (f - 0.8) / 0.2)))
            et = w["eto"][d] * np.where(live, kc, 0.15)
            soak(w["rain"][d] * 0.85, 0)
            for i in range(4):
                W[i] = np.maximum(WP * z * 0.9, W[i] - et * UPTAKE[i])
            lack = 4 * fc - W.sum(0)
            irr = np.where(live & (lack > 0.05 * cap), np.minimum(lack / (1 - leach), DOSE), 0)
            soak(irr, 1)
            use[d] = irr / 0.93  # потери в трубах и по краям
            e = (M / sat).mean(1)
            if y == 0:
                day[:, d] = (W.sum(0) / 4 / z, e[0] + e[1] * EC_SHOW, use[d])
            ece += np.where(live, e, 0)
            n += live
        out.append((ece / np.maximum(n, 1), use))
        soak(np.full(YEARS, float(SNOW + 25)), 0)
    return out, day


def tanks(w, litres):
    """Тепловой баланс баков по часам. litres: вода огорода, м³ в день; доливают её в 21:00."""
    T = np.full(YEARS, 8.0)
    out = np.zeros((2, DAYS, YEARS))  # в 6:00 и в 19:00
    hour = np.arange(24)
    light = np.clip(np.sin((hour - 5) / 15 * np.pi), 0, None) * ((hour >= 5) & (hour <= 20))
    light /= light.sum()
    wave = -np.cos((hour - 4) / 24 * 2 * np.pi)  # холоднее всего в 4 утра
    for d in range(DAYS):
        for h in range(24):
            air = w["t"][d] + (w["t"][d] - w["lo"][d]) * wave[h]
            T = T + (w["sun"][d] * light[h] * TANK_SUN * 0.85 + 0.036 * TANK_SKIN * (air - T)) * 1000 / (4.19 * TANK_KG)
            if h == 21:
                k = litres[d] * 1000 / TANK_KG
                T = T * (1 - k) + WELL_T * k
            if h in (6, 19):
                out[h == 19 and 1 or 0, d] = T
    return out


def when(c, w):
    """Лучшие дни посадки: земля прогрелась, урожай хорош и в среднем, и в плохие годы."""
    best = []
    for i in range(8, 72):
        if (w["soil"][i] >= c["soil"]).mean() < 0.75:
            continue
        d = D0 + timedelta(i)
        q = grow(c, w, (d.month, d.day))[0]
        best.append((0.5 * q.mean() + 0.5 * np.percentile(q, 10), i))
    top = max(best)[0]
    ok = [i for v, i in best if v >= top - 0.05]
    a = b = max(best)[1]
    while a - 1 in ok:
        a -= 1
    while b + 1 in ok:
        b += 1
    return [(D0 + timedelta(x)).isoformat() for x in (a, min(b, a + 12))]


def frost(w):
    f, mid = w["lo"] <= 0, (date(2027, 7, 10) - D0).days
    last = np.where(f[:mid].any(0), mid - 1 - f[:mid][::-1].argmax(0), 0)
    first = np.where(f[mid:].any(0), mid + f[mid:].argmax(0), DAYS)
    return last, first


def streak(x):
    """Самая длинная череда дней подряд в каждом сезоне."""
    n, top = np.zeros(x.shape[1]), np.zeros(x.shape[1])
    for d in x:
        n = (n + 1) * d
        top = np.maximum(top, n)
    return top


def decades(w):
    """Прогноз по десятидневкам: вероятности, а не погода на конкретный день."""
    out = []
    for m in range(4, 10):
        for k in range(3):
            a = (date(2027, m, 1 + 10 * k) - D0).days
            b = (date(2027, m, 11 + 10 * k) if k < 2 else date(2027, m + 1, 1)) - D0
            b = min(b.days if hasattr(b, "days") else b, DAYS)
            if a < 0:
                continue
            t, lo = w["t"][a:b], w["lo"][a:b]
            hi = 2 * t - lo
            q = lambda x: [float(v) for v in np.percentile(x.mean(0), [10, 50, 90])]  # noqa: E731
            out.append(dict(m=m, k=k, day=q(hi), night=q(lo), cold=float(np.median(lo.min(0))), frost=float((lo <= 0).any(0).mean()),
                            rain=[float(v) for v in np.percentile(w["rain"][a:b].sum(0), [10, 50, 90])], soil=float(np.median(w["soil"][a:b].mean(0)))))
    return out


def run(leach, ec, field_m2, beds, micro):
    """beds и micro: [(имя в CROPS, площадь грядки)]. Возвращает сводку и воду по дням: поле, огород, микро ферма."""
    global EC_SHOW
    EC_SHOW = ec
    l0, f0 = frost(weather())
    w = weather(WARM_2027, RAIN_2027)
    last, first = frost(w)
    iso = lambda x: (D0 + timedelta(int(round(x)))).isoformat()  # noqa: E731
    res = dict(years=YEARS, warm=WARM_2027, norm=float((f0 - l0 - 1).mean()), frost_free=float((first - last - 1).mean()),
               last=iso(np.median(last)), last90=iso(np.percentile(last, 90)), first=iso(np.median(first)), first10=iso(np.percentile(first, 10)),
               decades=decades(w), crops=[])
    use, grown, days = {}, {}, {}
    for c in CROPS:
        g = grown[c["name"]] = grow(c, w)
        ye, day = water(c, w, g, leach, 5)
        (A1, B1), use[c["name"]] = ye[0]
        (A5, B5), _ = ye[-1]
        days[c["name"]] = day
        res["crops"].append(dict(
            name=c["name"], kg=c["kg"], salt=c["salt"], film=c["film"], q=[float(x) for x in np.percentile(g[0], np.arange(5, 100, 10))],
            ec1=[float(A1.mean()), float(B1.mean())], ec5=[float(A5.mean()), float(B5.mean())],
            ripe=float((g[0] >= 0.98).mean()), mm=float(use[c["name"]].sum(0).mean()), end=iso(np.median(g[2])), start=date(2027, *c["start"]).isoformat(), when=when(c, w)))
    pot = use[CROPS[0]["name"]] * field_m2 / 1000
    gar, mic = (sum(use[n] * m2 for n, m2 in x) / 1000 for x in (beds, micro))
    tank = tanks(w, gar + mic)  # баки у них общие
    res["tank"] = dict(june=float(np.median(tank[1][62:76])), july=float(np.median(tank[1][77:107])), cold=float((tank[1][52:138] < 16).mean()))

    # Урожай картофеля по 400 сезонам, кг с куста на пресной воде: погода и разброс самого поля
    each = grown[CROPS[0]["name"]][0] * np.random.RandomState(5).uniform(0.55, 0.90, YEARS)
    s0 = (date(2027, *CROPS[0]["start"]) - D0).days
    hot = (2 * w["t"] - w["lo"])[s0 + 40:s0 + 95]
    res["potato"] = dict(plant=[float(x) for x in np.percentile(each, np.arange(1, 100, 2))], hot=[float(x) for x in np.percentile((hot >= 30).sum(0), [10, 50, 90])],
                         dry=[float(x) for x in np.percentile(streak(w["rain"][16:139] < 2), [10, 50, 90])])
    # Проверка: средние по 400 сезонам против норм, на которых построена погода
    base, res["proof"] = weather(), []
    for m in range(5, 10):
        i = [(date(2027, m, 1) - D0).days, (date(2027, m + 1, 1) - D0).days if m < 9 else DAYS]
        res["proof"].append([m, float(daily(T_MEAN)[i[0]:i[1]].mean()), float(base["t"][i[0]:i[1]].mean()), float(daily(T_MIN)[i[0]:i[1]].mean()), float(base["lo"][i[0]:i[1]].mean()),
                             float(daily(RAIN)[i[0]:i[1]].sum() / 30.5), float(base["rain"][i[0]:i[1]].sum(0).mean())])

    # Три сезона для показа по дням: обычный, холодный, жаркий
    warmth, wet = w["t"][30:139].mean(0), w["rain"][16:139].sum(0)
    rank = lambda x: x.argsort().argsort() / YEARS  # noqa: E731
    F = np.stack([rank(x.astype(float) + np.linspace(0, 1e-6, YEARS)) for x in (warmth, wet, last, first, pot.sum(0))])
    res["scenes"] = []
    for name, aim in (("Обычный", (0.5, 0.5, 0.5, 0.5, 0.5)), ("Холодный", (0.1, 0.6, 0.9, 0.12, 0.2)), ("Жаркий", (0.92, 0.12, 0.35, 0.7, 0.93))):
        off = np.abs(F - np.array(aim)[:, None])
        i = int((off**2 + 99 * np.maximum(0, off - np.array([[0.08], [0.3], [0.06], [0.06], [0.3]]))).sum(0).argmin())
        pick = lambda x, k=1: [round(float(v) * k) for v in x[:, i]]  # noqa: E731
        crops = {}
        for c in CROPS:
            part, s, end, acc = grown[c["name"]]
            e = int(end[i])
            f = np.clip(acc[:, i] / c["gdd"][1], 0, 1)
            crops[c["name"]] = dict(s=s, e=e, a=round(100 * c["gdd"][0] / c["gdd"][1]), q=round(float(part[i]) * 100), f=[round(float(v) * 100) for v in f[s:e + 1]])
        res["scenes"].append(dict(name=name, t=pick(w["t"], 10), lo=pick(w["lo"], 10), rain=pick(w["rain"], 10), soil=pick(w["soil"], 10),
                                  pot=pick(pot, 100), gar=pick(gar, 1000), mic=pick(mic, 1000), wet=pick(days[CROPS[0]["name"]][0], 1000), ece=pick(days[CROPS[0]["name"]][1], 100),
                                  tank=pick(tank[1], 10), dawn=pick(tank[0], 10), crops=crops))
    return res, pot, gar, mic


def yields(r, ec, year5=True):
    """Доля урожая: среднее по сезонам и доля сезонов, где вышло не меньше 60%."""
    A, B = r["ec5" if year5 else "ec1"]
    a, b = r["salt"]
    k = max(0.0, 1 - b / 100 * max(0.0, A + B * ec - a))
    q = [x * k for x in r["q"]]
    return sum(q) / len(q), sum(x >= 0.6 for x in q) / len(q)
