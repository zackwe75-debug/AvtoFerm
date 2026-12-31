"""Мини и микро ферма без картофельного поля: доход, теплица из доски и плёнки, стеллаж с микрозеленью и рассадой.

Вызывается из market.py, результат попадает в window.MARKET.two. Отдельно не запускается.
Размеры теплиц проверяются по форме участков из web/data.js. Пары чисел - «дёшево, дорого».
"""
import math
from datetime import date, timedelta

import numpy as np
from shapely.affinity import rotate
from shapely.geometry import Polygon, box

import simulate as sim

SOLD = 0.7
SRC = {
    "wood": ("Прайс пиломатериалов: 25 × 150 × 6000, 150 000 ₸ за куб", "https://susamir.kz/price"),
    "wood2": ("Satu: доска обрезная, от 165 000 ₸ за куб", "https://satu.kz/almaty/Doska-obreznaya-25h150h6000.html"),
    "film": ("Satu, Караганда: плёнка 200 мкм 6 × 50 м, 170 000", "https://satu.kz/karaganda/Parniki"),
    "film2": ("OLX: тепличная плёнка оптом, 2 000 ₸ за кг", "https://www.olx.kz/d/kk/obyavlenie/teplichnaya-plenka-p-e-turtsiya-IDpxG1N.html"),
    "screw": ("Satu, Караганда: саморезы 3,5 × 50, от 1 200 ₸ за кг", "https://satu.kz/karaganda/Samorez-50.html"),
    "nail": ("OLX: гвозди, около 600 ₸ за кг", "https://www.olx.kz/stroitelstvo-remont/elementy-krepezha/gvozdi/"),
    "cups": ("Wildberries: стаканы 500 мл, 65 штук за 2 690 ₸", "https://global.wildberries.ru/brands/mops"),
    "cups2": ("Satu: стаканы 500 мл, 1000 штук за 15 000 ₸", "https://satu.kz/Stakany-pp.html"),
    "rack": ("Kaspi Объявления: металлические стеллажи от 20 000 ₸", "https://obyavleniya.kaspi.kz/a/prodayu-stellaji-121310219"),
    "rack2": ("Satu, Караганда: стеллажи 37 749–116 990", "https://satu.kz/karaganda/Stilazh.html"),
    "mgkz": ("Kaspi Объявления, Павлодар: коробочка микрозелени от 700 ₸", "https://obyavleniya.kaspi.kz/a/mikrozelen-121400457"),
    "batva": ("Batva, Астана: срез от 800 ₸, живой бокс от 1 200 ₸", "https://batva.kz/catalog"),
    "usu": ("Университет штата Юта: нормы семян и сроки микрозелени", "https://extension.usu.edu/yardandgarden/research/grow-your-own-microgreens"),
    "tray": ("Урожай с лотка по данным FARM, не научный опыт", "https://www.farmstandapp.com/?p=4516"),
    "power": ("Тарифы на свет в Карагандинской области с 10 декабря 2026", "https://bes.media/news/v-karagandinskoy-oblasti-izmenyatsya-tarify-na-elektroenergiyu/"),
    "tunnel": ("Университет Миссури: огурец в теплице, прибавка от четверти до двух раз", "https://extension.missouri.edu/news/many-vegetables-grow-well-in-high-tunnels"),
    "dec": ("NUR.KZ: помидоры и огурцы, 9 декабря 2026", "https://www.nur.kz/nurfin/economy/2468075-pomidory-podesheveli-a-ogurcy-podorozhali-v-kazahstane/"),
    "oct": ("NUR.KZ: огурцы, 7 октября 2026", "https://www.nur.kz/nurfin/economy/2440636-do-42-5-za-nedelyu-ogurcy-podorozhali-v-kazahstane/"),
}
# Кто где растёт: число грядок по 5 м² и половин по 4 м²; own - себе
OPEN = {"mini": dict(cherry=3, cucumber=1, tomato=1, dill=4, zucchini=2, own=1), "micro": dict(dill=2, cherry=2, zucchini=1, own=1)}
HOUSE = {"mini": dict(cherry=4, cucumber=2, tomato=1, dill=4, own=1), "micro": dict(dill=2, cherry=1, cucumber=1, pepper=1, own=1)}
RADISH = {"mini": 4, "micro": 0}  # м² редиса до зелени
OUT = 0.76 * 0.9                  # томат без плёнки, как в market.py
BOOST = dict(cherry=1.3, tomato=1.3, cucumber=1.3, pepper=1.3, dill=1.2, radish=1.0)  # прибавка от теплицы, оценка
SIZE = {"mini": (5.4, 18.6, 1.9, 3.1), "micro": (4.4, 8.7, 1.9, 2.9)}  # ширина, длина, стена, конёк
WOOD = (145000, 170000)           # ₸ за куб
FILM_M = (2200, 3400)             # ₸ за метр плёнки шириной 6 м
FILM_YEARS = 3
KWH = (25, 38)


def rnd(a, s=100):
    return [round(x / s) * s for x in a]


def plus(*a):
    return [sum(x[0] for x in a), sum(x[1] for x in a)]


def place(farm, k):
    """Теплица по осям грядок: стоит внутри участка и накрывает все грядки. Возвращает зазор до забора, м."""
    f, m = farm[k], farm["mini"]
    W, L, *_ = SIZE[k]
    poly, c = Polygon(f["poly"]), np.array([b["c"] for b in f["beds"]])
    # ось длины: у огорода u из модели, у микро ферма - вдоль стены дома (v)
    ax = np.array(m["u"]) if k == "mini" else np.array(f["poly"][1]) - np.array(f["poly"][0])
    ax = ax / np.hypot(*ax)
    ang, best = math.degrees(math.atan2(ax[1], ax[0])), (-1, None)
    bl, bw = f["bed"]
    beds = [rotate(box(x - bl / 2, y - bw / 2, x + bl / 2, y + bw / 2), ang) for x, y in c]
    for turn in np.linspace(-3, 3, 13):
        for du in np.linspace(-1, 1, 41):
            for dv in np.linspace(-0.6, 0.6, 25):
                x, y = c.mean(0) + du * ax + dv * np.array([-ax[1], ax[0]])
                r = rotate(box(x - L / 2, y - W / 2, x + L / 2, y + W / 2), ang + turn)
                if r.within(poly) and all(r.contains(b.buffer(-0.12)) for b in beds):
                    best = max(best, (poly.exterior.distance(r), (float(x), float(y), ang + turn)), key=lambda q: q[0])
    assert best[1], f"теплица {k} не входит в участок"
    return round(best[0], 2)


def house(k):
    """Раскрой теплицы: доска по сечениям, плёнка, крепёж."""
    W, L, h, top = SIZE[k]
    rise = top - h
    slope = math.hypot(W / 2, rise)
    bays = math.ceil(L / 2.35)
    pairs = math.ceil(L / 1.2) + 1
    side, ridge = 2 * (bays + 1), bays + 1
    # (название, сечение мм, штук, длина детали)
    wood = [
        ("Столбы по бокам", (100, 100), side, h + 0.7),
        ("Столбы под конёк", (100, 100), ridge, top + 0.7),
        ("Стойки дверей", (50, 100), 4, 2.6),
        ("Обвязка поверху и конёк", (50, 150), 3, L),
        ("Стропила", (50, 100), pairs * 2, slope + 0.2),
        ("Затяжки", (25, 150), pairs, W * 0.55),
        ("Обрешётка", (25, 100), 4, L),
        ("Доска понизу", (25, 150), 2, L + W),
        ("Укосины от ветра", (25, 150), 12, 2.6),
        ("Двери, две", (25, 100), 2, 9.5),
        ("Рейка поверх плёнки", (25, 50), 1, pairs * 2 * slope + 4 * L + 4 * (h + slope)),
    ]
    rows, cube = [], {}
    for name, (a, b), n, ln in wood:
        run = n * ln * 1.1  # запас на обрезки
        rows.append(dict(name=name, sec=f"{a} × {b}", n=n, len=round(ln, 1), run=round(run)))
        cube[(a, b)] = cube.get((a, b), 0) + run
    vol = sum(a * b * r / 1e6 for (a, b), r in cube.items())
    boards = [dict(sec=f"{a} × {b} × 6 м", n=math.ceil(r / 6)) for (a, b), r in sorted(cube.items(), reverse=True)]
    around = 2 * h + 2 * slope + 0.6  # от земли через конёк до земли, края прикопать
    film = math.ceil(2 * (L + 0.6) + 2 * (top + 0.4))
    assert around <= 12 - 0.5 and W + 0.4 <= 6
    screw = (pairs * (8 + 6 + 8) + side * 8 + 12 * 6 + 200) * 0.009   # саморез 5 × 90, 9 г
    small = wood[-1][3] / 0.25 * 0.0022                              # 3,5 × 45 через 25 см
    nails = pairs * 2 * 4 * 0.012 + 1
    kg = [math.ceil(screw), math.ceil(small), math.ceil(nails)]
    m = L * W
    items = [
        dict(name="Доска и брус, сосна 2 сорт", qty=f"{vol:.2f} м³".replace(".", ","), cost=[vol * x for x in WOOD], src=["wood", "wood2"], part="wood"),
        dict(name="Плёнка для теплиц 200 мкм, 6 м шириной", qty=f"{film} м", cost=[film * x for x in FILM_M], src=["film", "film2"], part="film"),
        dict(name="Саморезы 5 × 90 и 3,5 × 45", qty=f"{kg[0]} и {kg[1]} кг", cost=[(kg[0] + kg[1]) * x for x in (1200, 2500)], src=["screw"], part="nail"),
        dict(name="Гвозди 120 мм", qty=f"{kg[2]} кг", cost=[kg[2] * x for x in (600, 1000)], src=["nail"], part="nail"),
        dict(name="Уголки и пластины перфорированные", qty=f"{pairs * 2 + side} шт", cost=[(pairs * 2 + side) * x for x in (80, 200)], part="nail"),
        dict(name="Пропитка от гнили и битум на низ столбов", qty=f"{math.ceil(vol * 6)} л и 1 ведро", cost=[math.ceil(vol * 6) * 600 + 3000, math.ceil(vol * 6) * 1200 + 6000], part="nail"),
        dict(name="Петли, ручки, крючки, скобы, лента для плёнки", qty="набор", cost=[5000, 11000], part="nail"),
        dict(name="Труба 25 мм и верёвка: поднимать бока для воздуха", qty=f"{math.ceil(2 * L)} м", cost=[2 * L * 250, 2 * L * 450], part="nail"),
        dict(name="Сетка и шпагат для подвязки", qty=f"{round(m * 0.5)} м²", cost=[m * 60, m * 130], part="water"),
    ]
    return dict(w=W, l=L, h=h, top=top, area=round(m), vol=round(vol, 2), wood=rows, boards=boards, film=film, pairs=pairs, bays=bays, items=items)


def frost():
    """Когда в теплице уже не мёрзнет: последний и первый заморозок, 9 сезонов из 10."""
    w = sim.weather(sim.WARM_2027, sim.RAIN_2027)
    mid = (date(2027, 7, 10) - sim.D0).days
    out = {}
    for name, add in (("open", 0), ("film", 3), ("cover", 5)):
        cold = w["lo"] + add <= 0
        last = np.where(cold[:mid].any(0), mid - 1 - cold[:mid][::-1].argmax(0), 0)
        first = np.where(cold[mid:].any(0), mid + cold[mid:].argmax(0), sim.DAYS - 1)
        out[name] = [(sim.D0 + timedelta(int(np.percentile(last, 90)) + 1)).isoformat(), (sim.D0 + timedelta(int(np.percentile(first, 10)))).isoformat()]
    return out


def build(crops, farm, cost):
    by = {c["id"]: c for c in crops}
    size = {"mini": 5, "micro": 4}

    def income(plan, k, shut):
        rows = []
        for i, n in list(plan[k].items()) + ([("radish", RADISH[k] / size[k])] if RADISH[k] else []):
            if i == "own":
                continue
            # без теплицы плёнка есть только на трёх черри и огурце мини фермы и укрывное на микро
            f = BOOST.get(i, 1) if shut else OUT if i == "tomato" else 1
            a = n * size[k]
            rows.append(dict(id=i, n=n, area=a, kg=round(by[i]["kg"] * SOLD * f * a), sum=[round(x * f * a) for x in by[i]["m2"]]))
        return rows

    total = lambda rows: [sum(r["sum"][i] for r in rows) for i in (0, 1, 2)]  # noqa: E731
    op, ho = ({k: income(p, k, s) for k in size} for p, s in ((OPEN, 0), (HOUSE, 1)))
    o, h = (total(x["mini"] + x["micro"]) for x in (op, ho))

    drip = plus(*[[v * k for v in cost(i, 1)] for i, k in (("tape20", 1), ("offtake", .6), ("plugs", .6), ("filter34", 1), ("hose25", 1), ("pump24", 1), ("psu24", 1))])
    hoops, cover, ec = cost("hoops", 1), cost("cover", 1), cost("ec", 1)
    fertig = plus(*[cost(i, 1) for i in ("venturi", "citric", "micro", "mgso4", "mkp")])
    timer, scale, tanks, rackl = [3000, 8000], [12000, 25000], [50000, 90000], [30000, 55000]
    seeds, cups, fert, power = [12000, 25000], [15000, 28000], [3000, 8000], [3000, 7000]
    half = [x / 2 for x in hoops]
    cup = lambda n: [n * .75 * 150, n * .75 * 350]  # noqa: E731  рассада на продажу
    # В «Минимуме» плёнка на две грядки из четырёх: половина тёплых культур мини фермы идёт без неё
    warm = [sum(r["sum"][i] for r in op["mini"] if r["id"] in ("cherry", "cucumber")) / 2 * (1 - OUT) for i in (0, 1)]
    houses = {k: house(k) for k in size}
    for k in size:
        houses[k]["gap"] = place(farm, k)
        houses[k]["once"] = rnd(plus(*[i["cost"] for i in houses[k]["items"]]))
        for i in houses[k]["items"]:
            i["cost"] = rnd(i["cost"])
    frame = plus(*[houses[k]["once"] for k in size])
    film = [sum(houses[k]["film"] for k in size) * x / FILM_YEARS for x in FILM_M]

    def plan(name, tone, hours, once, year, inc):
        once, year = plus(*[c for _, c in once]), plus(*[c for _, c in year])
        net = (sum(inc) - sum(year)) / 2
        return dict(name=name, tone=tone, hours=hours, once=rnd(once, 1000), year=rnd(year, 1000), income=rnd(inc, 1000), net=round(net, -3), worst=round(inc[0] - year[1], -3), back=round(sum(once) / 2 / net, 1))

    A = [("Измеритель соли в воде", ec), ("Капельный полив и насос из баков", drip), ("Плёнка на две грядки", half), ("Укрывное", cover), ("Весы, ящики, пакеты", scale)]
    AY = [("Семена", seeds), ("Стаканы и грунт", cups), ("Удобрения", fert), ("Свет", power)]
    B = [("Плёнка ещё на две грядки", half), ("Таймер полива", timer), ("Подкормка через шланг", fertig), ("Два бака по 1000 л, если своих мало", tanks), ("Стеллаж с лампами, 200 стаканов", rackl)]
    BY = [("Стаканы и грунт на 200 штук", [12000, 22000]), ("Свет для ламп", [5000, 9000])]
    G = [("Две теплицы: доска, плёнка, крепёж", frame), ("Измеритель соли в воде", ec), ("Капельный полив и насос из баков", drip), ("Таймер полива", timer), ("Подкормка через шланг", fertig), ("Весы, ящики, пакеты", scale)]
    GY = AY + [("Замена плёнки раз в три года, на год", film), ("Стаканы и грунт ещё на 200 штук", [12000, 22000])]
    inc = [o[:2], o[:2], h[:2]]
    plans = [
        plan("Минимум", "Проверить воду и покупателей", "2–3 часа в день", A, AY, [a - w + c for a, w, c in zip(inc[0], warm, cup(60))]),
        plan("Необходимый", "Всё под плёнкой, полив по таймеру, рассада на продажу", "около 1,5 часа в день", A + B, AY + BY, [a + c for a, c in zip(inc[1], cup(240))]),
        plan("Две теплицы", "Вместо дуг высокая теплица над всеми грядками", "около 2 часов в день", G, GY, [a + c for a, c in zip(inc[2], cup(240))]),
    ]
    for p, x, y in zip(plans, (A, A + B, G), (AY, AY + BY, GY)):
        p["buy"] = [dict(name=n, cost=rnd(c)) for n, c in x]
        p["yearly"] = [dict(name=n, cost=rnd(c)) for n, c in y]

    # Стеллаж 120 × 50 см, пять полок: четыре под лампами, нижняя тёмная для всходов
    rack = [
        dict(name="Стеллаж металлический 120 × 50 × 185 см, 5 полок", qty="1 шт", cost=[20000, 38000], src=["rack", "rack2"]),
        dict(name="Лампы светодиодные линейные 36 Вт, 120 см, белые 6500 K", qty="8 шт", cost=[16000, 36000]),
        dict(name="Лотки 50 × 25 см: с дырками и без", qty="по 20 шт", cost=[16000, 32000]),
        dict(name="Розетка с таймером, удлинитель, вентилятор", qty="набор", cost=[8000, 16000]),
        dict(name="Опрыскиватель, ножницы, кухонные весы", qty="набор", cost=[6000, 12000]),
    ]
    tray = [  # на один лоток
        dict(name="Семена: горох 150–300 г или редис 42 г", cost=[120, 350], src=["usu"]),
        dict(name="Коврик или грунт", cost=[80, 180]),
        dict(name="Свет: 4 полки ламп 16 часов в день на 16 лотков в неделю", cost=[8 * .036 * 16 * 7 / 16 * x for x in KWH], src=["power"]),
        dict(name="Чистая вода и мойка лотков", cost=[10, 30]),
    ]
    rack_sum = rnd(plus(*[r["cost"] for r in rack]))
    per_tray = plus(*[t["cost"] for t in tray])
    # лоток 250–400 г, коробочка 50 г; коробки режут под заказ, списывается четверть
    cup1 = [dict(name="Стакан 500 мл", cost=[15, 45], src=["cups2", "cups"]), dict(name="Грунт, 0,45 л", cost=[25, 45]), dict(name="Семя", cost=[4, 15]), dict(name="Свет и подкормка", cost=[6, 12])]
    for t in tray:
        t["cost"] = [round(x) for x in t["cost"]]
    return dict(
        size={k: dict(area=farm[k]["area"], bed=farm[k]["bed_m2"]) for k in size}, open=op, house=ho, open_sum=o, house_sum=h, plans=plans, houses=houses,
        film_year=rnd(film), frost=frost(), src=SRC,
        micro=dict(rack=rack, once=rack_sum, tray=tray, per_tray=[round(x) for x in per_tray], box=[25, 45], grams=325, pack=50, lose=0.25, price=[400, 700], slots=16, cups=240, cup=cup1, cup_sum=[sum(c["cost"][i] for c in cup1) for i in (0, 1)], cup_price=[150, 350]),
    )
