"""Synthetic name tables.

Partial public lists only: Census 2010 surname ranks and SSA given-name ranks.
Weights are approximate published magnitudes, renormalized over this list.
They are not a full-file extract and they are not a list of real people.
"""

SURNAMES = [
    ("Smith", 2442), ("Johnson", 1932), ("Williams", 1625), ("Brown", 1437),
    ("Jones", 1425), ("Garcia", 1166), ("Miller", 1161), ("Davis", 1116),
    ("Rodriguez", 1094), ("Martinez", 1060), ("Hernandez", 1043), ("Lopez", 874),
    ("Gonzalez", 841), ("Wilson", 801), ("Anderson", 784), ("Thomas", 756),
    ("Taylor", 751), ("Moore", 724), ("Jackson", 708), ("Martin", 702),
    ("Lee", 693), ("Perez", 681), ("Thompson", 664), ("White", 660),
    ("Harris", 624), ("Sanchez", 612), ("Clark", 562), ("Ramirez", 557),
    ("Lewis", 531), ("Robinson", 529), ("Walker", 523), ("Young", 484),
    ("Allen", 482), ("King", 465), ("Wright", 458), ("Scott", 439),
    ("Torres", 437), ("Nguyen", 437), ("Hill", 434), ("Flores", 433),
    ("Green", 430), ("Adams", 427), ("Nelson", 424), ("Baker", 419),
    ("Hall", 407), ("Rivera", 399), ("Campbell", 386), ("Mitchell", 384),
    ("Carter", 376), ("Roberts", 375),
]

# (visible, weight, sex, canonical)
GIVEN = [
    ("James", 480, "M", "James"), ("John", 450, "M", "John"),
    ("Robert", 440, "M", "Robert"), ("Michael", 430, "M", "Michael"),
    ("William", 380, "M", "William"), ("David", 360, "M", "David"),
    ("Richard", 250, "M", "Richard"), ("Joseph", 240, "M", "Joseph"),
    ("Thomas", 230, "M", "Thomas"), ("Charles", 210, "M", "Charles"),
    ("Mary", 320, "F", "Mary"), ("Patricia", 240, "F", "Patricia"),
    ("Jennifer", 260, "F", "Jennifer"), ("Linda", 220, "F", "Linda"),
    ("Elizabeth", 250, "F", "Elizabeth"), ("Barbara", 180, "F", "Barbara"),
    ("Susan", 170, "F", "Susan"), ("Jessica", 190, "F", "Jessica"),
    ("Sarah", 180, "F", "Sarah"), ("Karen", 150, "F", "Karen"),
    ("Bob", 40, "M", "Robert"), ("Bill", 35, "M", "William"),
    ("Jim", 30, "M", "James"), ("Liz", 28, "F", "Elizabeth"),
    ("Pat", 22, "F", "Patricia"),
]

NICKNAME_TO_CANON = {
    "Bob": "Robert",
    "Bill": "William",
    "Jim": "James",
    "Liz": "Elizabeth",
    "Pat": "Patricia",
}
