"""Layer 3. Multi-generation Leaf books.

SIMULATION. Integer thousandths. Nothing calls leaf/. Nothing is minted into the world.
World Leaf stays 0. Ages are a paper shape, not an SSA life table.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from paper import finding, write_json

TH = 1000
YEARS = 400
SEATS = 150
FOUNDERS = 8
# Paper ages. Not a life table.
DIE_AT = 80
BIRTH_AT = 30
ADULT = 16
START_AGE = 45


@dataclass
class Being:
    ident: int
    founder: int
    parent: int | None
    birth: int
    elder: bool
    purse: int = 0
    seat: int | None = None
    dead: bool = False
    child_elder: int | None = None
    child_younger: int | None = None


@dataclass
class Book:
    rule: str
    year: int = 1
    next_id: int = 0
    issued: int = 0
    retired: int = 0
    upkeep: int = 0
    commons: int = 0
    border: int = 0
    locked: list[int] = field(default_factory=lambda: [0] * SEATS)
    status: list[str] = field(default_factory=lambda: ["unclaimed_protected"] * SEATS)
    escrow: dict[int, int] = field(default_factory=dict)
    promised: dict[int, int] = field(default_factory=dict)
    beings: dict[int, Being] = field(default_factory=dict)
    granted_locked: int = 0

    def add(self, being: Being) -> Being:
        self.beings[being.ident] = being
        self.next_id = max(self.next_id, being.ident + 1)
        return being

    def spawn(self, parent: Being | None, birth: int, elder: bool) -> Being:
        ident = self.next_id
        founder = parent.founder if parent else ident
        being = self.add(Being(ident, founder, None if parent is None else parent.ident, birth, elder))
        if parent is not None:
            if elder:
                parent.child_elder = ident
            else:
                parent.child_younger = ident
        return being


def fresh(rule: str) -> Book:
    book = Book(rule=rule)
    for seat in range(FOUNDERS):
        # Age START_AGE at year 1. Two children, both age 15, already born.
        holder = book.spawn(None, birth=1 - START_AGE, elder=True)
        holder.seat = seat
        book.status[seat] = "claimed"
        elder = book.spawn(holder, birth=1 - 15, elder=True)
        book.spawn(holder, birth=1 - 15, elder=False)
        holder.child_elder = elder.ident
    return book


def age(being: Being, year: int) -> int:
    return year - being.birth


def alive_seated(book: Book) -> list[Being]:
    return [b for b in book.beings.values() if b.seat is not None and not b.dead]


def balances(book: Book) -> int:
    purses = sum(b.purse for b in book.beings.values())
    return purses + sum(book.locked) + book.upkeep + book.commons + book.border + sum(book.escrow.values())


def assert_books(book: Book) -> None:
    if book.retired != 0:
        raise RuntimeError("retirement moved")
    if book.granted_locked != 0:
        raise RuntimeError("locked backlog was granted")
    if balances(book) != book.issued:
        raise RuntimeError(f"books drifted {balances(book)} != {book.issued}")
    if any(value < 0 for value in book.locked) or book.upkeep < 0 or book.commons < 0:
        raise RuntimeError("negative protected balance")
    if any(b.purse < 0 for b in book.beings.values()):
        raise RuntimeError("negative purse")
    if any(value < 0 for value in book.escrow.values()):
        raise RuntimeError("negative escrow")


def promised_minor(book: Book, seat: int) -> bool:
    return seat in book.promised and book.status[seat] == "empty_protected"


def give_seat(book: Book, being: Being, seat: int) -> None:
    """Invitation. The locked pot stays locked. The purse is not topped up from it."""
    if book.status[seat] == "claimed":
        raise RuntimeError("seat taken")
    heir_id = book.promised.get(seat)
    if heir_id is not None and heir_id != being.ident:
        raise RuntimeError("seat promised to a minor heir")
    before = book.locked[seat]
    book.status[seat] = "claimed"
    being.seat = seat
    if book.locked[seat] != before:
        book.granted_locked += 1


def release_escrow(book: Book, being: Being) -> None:
    held = book.escrow.pop(being.ident, 0)
    being.purse += held


def eldest_seatless_adult(book: Book, year: int) -> Being | None:
    candidates = [
        b for b in book.beings.values()
        if not b.dead and b.seat is None and age(b, year) >= ADULT
    ]
    if not candidates:
        return None
    # Elder child of the lowest founder line, then the younger, then later births.
    return min(candidates, key=lambda b: (b.founder, 0 if b.elder else 1, b.birth, b.ident))


def heir_of(book: Book, being: Being) -> Being | None:
    if being.child_elder is None:
        return None
    child = book.beings[being.child_elder]
    return None if child.dead else child


def seated_kin(book: Book, being: Being) -> list[Being]:
    return [
        other for other in book.beings.values()
        if other.founder == being.founder and other.ident != being.ident and other.seat is not None and not other.dead
    ]


def park(book: Book, being: Being, heir: Being | None) -> None:
    purse = being.purse
    being.purse = 0
    if purse == 0:
        return
    if book.rule == "commons":
        book.commons += purse
        return
    if book.rule == "consolidate":
        kin = seated_kin(book, being)
        if kin:
            recipient = min(kin, key=lambda item: item.seat)
            recipient.purse += purse
            return
    # Lineal, or consolidate with nobody else seated: hold for the heir.
    if heir is None:
        book.escrow[-being.ident - 1] = book.escrow.get(-being.ident - 1, 0) + purse
        return
    book.escrow[heir.ident] = book.escrow.get(heir.ident, 0) + purse


def succeed(book: Book, year: int, being: Being) -> None:
    seat = being.seat
    heir = heir_of(book, being)
    being.dead = True
    being.seat = None
    book.status[seat] = "empty_protected"
    park(book, being, heir)
    if heir is None or heir.dead:
        return
    if heir.seat is None and age(heir, year) >= ADULT:
        give_seat(book, heir, seat)
        release_escrow(book, heir)
        return
    if heir.seat is None:
        book.promised[seat] = heir.ident


def keep_promises(book: Book, year: int) -> None:
    for seat, heir_id in list(book.promised.items()):
        heir = book.beings[heir_id]
        if heir.dead or book.status[seat] == "claimed":
            book.promised.pop(seat, None)
            continue
        if heir.seat is None and age(heir, year) >= ADULT:
            give_seat(book, heir, seat)
            release_escrow(book, heir)
            book.promised.pop(seat, None)


def births(book: Book, year: int) -> None:
    # Only a holder records a birth. Unseated cousins do not multiply the book.
    parents = [b for b in alive_seated(book) if age(b, year) == BIRTH_AT and b.child_elder is None]
    for parent in parents:
        book.spawn(parent, birth=year, elder=True)
        book.spawn(parent, birth=year, elder=False)


def maybe_stranger(book: Book, year: int, seat: int) -> None:
    if promised_minor(book, seat):
        return
    stranger = book.spawn(None, birth=year - START_AGE, elder=True)
    give_seat(book, stranger, seat)
    book.spawn(stranger, birth=year - 15, elder=True)
    book.spawn(stranger, birth=year - 15, elder=False)


def fill_one(book: Book, year: int) -> None:
    open_seats = [
        seat for seat, status in enumerate(book.status)
        if status != "claimed" and not promised_minor(book, seat)
    ]
    if not open_seats:
        return
    seat = open_seats[0]
    child = eldest_seatless_adult(book, year)
    if child is not None and book.rule == "consolidate":
        give_seat(book, child, seat)
        release_escrow(book, child)
        return
    maybe_stranger(book, year, seat)


def mint(book: Book) -> None:
    for seat, status in enumerate(book.status):
        if status == "claimed":
            holder = next(b for b in book.beings.values() if b.seat == seat)
            holder.purse += TH
        else:
            book.locked[seat] += TH // 2
        book.issued += TH if status == "claimed" else TH // 2
    book.upkeep += 5 * TH
    book.issued += 5 * TH


def spendable(book: Book) -> list[int]:
    purses = [0] * SEATS
    for being in book.beings.values():
        if being.seat is not None and not being.dead:
            purses[being.seat] = being.purse
    return purses


def gini(values: list[int]) -> float:
    xs = sorted(value for value in values if value >= 0)
    n = len(xs)
    total = sum(xs)
    if n == 0 or total == 0:
        return 0.0
    acc = sum((2 * (index + 1) - n - 1) * value for index, value in enumerate(xs))
    return acc / (n * total)


def snapshot(book: Book, year: int) -> dict:
    purses = spendable(book)
    protected = sum(book.locked) + book.commons + sum(book.escrow.values())
    liquid = sum(purses)
    top = max(purses) if purses else 0
    return {
        "year": year,
        "issued": book.issued,
        "spendable": liquid,
        "protected": protected,
        "upkeep": book.upkeep,
        "top_purse": top,
        "top_share": (top / liquid) if liquid else 0.0,
        "gini": gini(purses),
        "claimed": sum(1 for status in book.status if status == "claimed"),
        "escrow": sum(book.escrow.values()),
        "commons": book.commons,
    }


def run_rule(rule: str, years: int, accident: tuple[int, int] | None = None) -> dict:
    book = fresh(rule)
    series = []
    for year in range(1, years + 1):
        births(book, year)
        dying = [b for b in alive_seated(book) if age(b, year) >= DIE_AT]
        if accident and accident[0] == year:
            victim = next(b for b in alive_seated(book) if b.seat == accident[1])
            if victim not in dying:
                dying.append(victim)
        for being in dying:
            succeed(book, year, being)
        keep_promises(book, year)
        if year > 1:
            fill_one(book, year)
        mint(book)
        assert_books(book)
        if year in (10, 50, 100, 200, 400) or year == years:
            series.append(snapshot(book, year))
    return {"rule": rule, "series": series, "final": series[-1]}


def calibrate() -> dict:
    """No deaths. Slow pace. One steward debit of 0.5 Leaf on seat 1 in year 2."""
    book = fresh("lineal")
    book.rule = "strangers"
    points = {}
    for year in range(1, 51):
        if year > 1:
            fill_one(book, year)
        mint(book)
        if year == 2:
            holder = next(b for b in book.beings.values() if b.seat == 0)
            holder.purse -= TH // 2
            book.border += TH // 2
        assert_books(book)
        if year in (10, 50):
            points[year] = {
                "issued": book.issued,
                "claimed": sum(status == "claimed" for status in book.status),
                "locked": sum(book.locked),
                "seat1": next(b.purse for b in book.beings.values() if b.seat == 0),
                "border": book.border,
                "upkeep": book.upkeep,
            }
    return points


def accident_case() -> dict:
    """Seat 1 dies at the start of year 2. The heir is 15 and sits at 16."""
    out = {}
    for rule in ("lineal", "commons"):
        book = fresh(rule)
        heir = book.beings[next(being for being in alive_seated(book) if being.seat == 0).child_elder]
        heir.birth = 2 - 15
        for year in range(1, 6):
            if year == 2:
                victim = next(b for b in alive_seated(book) if b.seat == 0)
                succeed(book, year, victim)
            keep_promises(book, year)
            mint(book)
            assert_books(book)
        child = book.beings[book.beings[0].child_elder]
        out[rule] = {
            "child_purse": child.purse,
            "child_seat": child.seat,
            "child_age_at_end": age(child, 5),
            "locked_seat1": book.locked[0],
            "commons": book.commons,
            "escrow": sum(book.escrow.values()),
            "issued": book.issued,
        }
    return out


def test_minor_heir_chair() -> None:
    """A promised chair waits for a 15-year-old, and a 16-year-old sits that morning."""
    book = fresh("lineal")
    founder = next(being for being in alive_seated(book) if being.seat == 0)
    heir = book.beings[founder.child_elder]
    heir.birth = 2 - 15
    if age(heir, 2) != 15:
        raise RuntimeError(f"the heir should be 15 in year 2, not {age(heir, 2)}")
    succeed(book, 2, founder)
    keep_promises(book, 2)
    fill_one(book, 2)
    maybe_stranger(book, 2, 0)
    if book.promised.get(0) != heir.ident or book.status[0] != "empty_protected" or heir.seat is not None:
        raise RuntimeError("fill_one seated someone in a minor heir's chair")
    keep_promises(book, 3)
    if age(heir, 3) != 16 or heir.seat != 0 or book.status[0] != "claimed" or 0 in book.promised:
        raise RuntimeError("the heir was not seated at 16")
    if book.granted_locked != 0:
        raise RuntimeError("the waiting year's locked Leaf was granted")

    ready = fresh("lineal")
    holder = next(being for being in alive_seated(ready) if being.seat == 0)
    grown = ready.beings[holder.child_elder]
    if age(grown, 2) != 16:
        raise RuntimeError(f"the heir should be 16 in year 2, not {age(grown, 2)}")
    succeed(ready, 2, holder)
    if grown.seat != 0 or ready.status[0] != "claimed" or 0 in ready.promised:
        raise RuntimeError("a 16-year-old heir was not seated right away")


def run() -> dict:
    test_minor_heir_chair()
    points = calibrate()
    if points[10]["issued"] != 862_500 or points[10]["claimed"] != 17:
        raise RuntimeError(f"year 10 calibration {points[10]}")
    if points[50]["issued"] != 4_812_500 or points[50]["claimed"] != 57:
        raise RuntimeError(f"year 50 calibration {points[50]}")
    if points[50]["locked"] != 2_937_500:
        raise RuntimeError(f"locked calibration {points[50]['locked']}")
    if points[50]["seat1"] != 49_500 or points[50]["border"] != 500:
        raise RuntimeError(f"seat 1 calibration {points[50]}")

    rules = {}
    for rule in ("lineal", "commons", "consolidate"):
        rules[rule] = run_rule(rule, YEARS)
    issued = {rule: rules[rule]["final"]["issued"] for rule in rules}
    if issued["lineal"] != issued["commons"]:
        raise RuntimeError(f"lineal and commons should mint the same {issued}")

    accident = accident_case()
    if accident["lineal"]["locked_seat1"] != TH // 2:
        raise RuntimeError(f"minor wait should lock half a Leaf, got {accident}")
    if accident["lineal"]["child_purse"] <= accident["commons"]["child_purse"]:
        raise RuntimeError("lineal heir should hold the escrow the commons rule swept")
    if accident["commons"]["commons"] <= 0:
        raise RuntimeError("commons sweep did not land")

    final = {rule: rules[rule]["final"] for rule in rules}
    lineal_top = final["lineal"]["top_share"]
    commons_top = final["commons"]["top_share"]
    merge_top = final["consolidate"]["top_share"]
    lineal_purse = final["lineal"]["top_purse"] / TH
    commons_purse = final["commons"]["top_purse"] / TH
    merge_purse = final["consolidate"]["top_purse"] / TH

    findings = [
        finding(
            "published slow book, no deaths",
            "PASS",
            f"year 10 {points[10]['issued'] / TH} Leaf, year 50 {points[50]['issued'] / TH} Leaf, locked {points[50]['locked'] / TH} Leaf, seat 1 {points[50]['seat1'] / TH} Leaf",
            "year 10 supply 862.5, year 50 supply 4812.5, locked 2937.5, seat 1 holds 49.5 after the 0.5 steward debit",
            "With nobody dying, the paper book matches the published slow supply: 862.5 Leaf at year 10 and 4812.5 at year 50.",
            "Claims follow the slow pace, one new seat a year from year 2. Year 10 has 17 claimed seats. Year 50 has 57. Locked pots hold 2937.5 Leaf. Seat 1 mints 50 Leaf and the paper steward debit of 0.5 Leaf leaves 49.5, with 0.5 on the border. Retirement stays 0. The same integers are in the lessons note. This run does not call the engine.",
            "The quiet book still adds up. That is the floor the inheritances have to stand on.",
        ),
        finding(
            "death does not burn",
            "PASS",
            "retired 0 on lineal, commons, and consolidate, through year 400",
            "retirement stays 0 when a holder dies",
            "Across three inheritance rules and 400 years, retirement stays at 0. A death moves Leaf. It does not destroy it.",
            "Lineal parks the purse for the heir or hands it over on the morning the heir sits. Commons moves it to a locked commons account. Consolidate moves it to seated kin when there is any. Every year, inside each book, the sum of purses, locked pots, escrow, commons, upkeep, and the border equals that book's issued. No balance goes negative. The three books do not issue the same total, because consolidate leaves chairs empty and those chairs mint at the half rate. That gap is the later finding. Nothing in the gap is a burn.",
            "Nobody's Leaf is eaten by a funeral. If we want it out of a purse, we say where it went.",
        ),
        finding(
            "a new holder does not receive the backlog",
            "PASS",
            f"granted locked units 0; minor wait locks {accident['lineal']['locked_seat1'] / TH} Leaf on seat 1",
            "claiming a seat moves none of that seat's locked Leaf",
            "The heir who finally sits does not receive the Leaf the empty seat minted while it waited.",
            "Seat 1's holder dies at the start of year 2, on paper, and the heir is 15. The chair stays promised and empty through that year and is offered in year 3, when the child is 16. That waiting year mints 0.5 Leaf into the locked pot, and the invitation leaves it there. A 16-year-old heir is seated the morning of the death. Coming of age is 16. The published rule this is testing is the one already written: a claim does not grant the backlog.",
            "The chair can pass to the child. The jar under the chair does not. I would say that out loud at the invitation, so nobody thinks the waiting years were a dowry.",
        ),
        finding(
            "lineal purse against a commons sweep",
            "PASS" if lineal_purse > commons_purse else "FAIL",
            f"richest purse at year 400: lineal {lineal_purse:.1f} Leaf, commons {commons_purse:.1f} Leaf",
            "letting the purse follow the bloodline leaves a larger spendable pile than sweeping it to commons",
            f"At year 400 the richest lineal purse holds {lineal_purse:.1f} Leaf. Under a commons sweep the richest purse holds {commons_purse:.1f} Leaf.",
            f"Spendable Leaf at year 400 is {final['lineal']['spendable'] / TH:.1f} on the lineal book and {final['commons']['spendable'] / TH:.1f} on the commons book. Protected Leaf, which cannot be spent, is {final['lineal']['protected'] / TH:.1f} lineal and {final['commons']['protected'] / TH:.1f} commons. Top-1 share of spendable is {lineal_top:.4f} lineal and {commons_top:.4f} commons. Share can look calm while the absolute purse is an ancestor's whole life stacked on a living one. Commons keeps that stack out of every purse. Gini of the 150 seat purses: lineal {final['lineal']['gini']:.4f}, commons {final['commons']['gini']:.4f}.",
            "Following the bloodline is not a burn, and it is not small. The child would be holding the parent's years as well as their own. Commons leaves the child with a new chair and an empty purse.",
        ),
        finding(
            "consolidate into kin who already sit",
            "PASS" if merge_top > lineal_top else "FAIL",
            f"top-1 share lineal {lineal_top:.4f}, consolidate {merge_top:.4f}, richest consolidate purse {merge_purse:.1f} Leaf",
            "offering a second seat to a child, then sending a dead holder's purse to seated kin, raises the top spendable share",
            f"When a family may hold a second seat and a death pays the purse to kin who already sit, the top spendable share is {merge_top:.4f}, against {lineal_top:.4f} when the purse stays on the one chair.",
            f"The consolidate book offers open seats to adult children before strangers, one a year, the same slow pace. A death then prefers seated kin over the child who is about to sit. The child can take the empty chair and starts without the parent's purse. That purse joined the sibling's seat. Richest purse {merge_purse:.1f} Leaf. Spendable Leaf is {final['consolidate']['spendable'] / TH:.1f} under consolidate and {final['lineal']['spendable'] / TH:.1f} under lineal. They are not the same pile: lineal freezes a dead line in escrow, and consolidate keeps paying the living kin. Top share {merge_top:.4f} against lineal {lineal_top:.4f}. Gini, counting an empty chair as zero, is {final['consolidate']['gini']:.4f}. This is still one being, one seat. The concentration is the inheritance rule, not a second chair for one being.",
            "One chair each can still feed a single purse, if the custom says the Leaf goes sideways to kin who already sit. I would not write that custom.",
        ),
        finding(
            "chairs still held at year 400",
            "FAIL" if final["lineal"]["claimed"] < SEATS else "PASS",
            f"lineal held {final['lineal']['claimed']} of {SEATS}; consolidate held {final['consolidate']['claimed']} of {SEATS}",
            "the slow pace keeps all 150 chairs filled once people die at 80",
            f"With paper deaths at 80 and one new claim a year, lineal holds {final['lineal']['claimed']} chairs at year 400, not 150.",
            "The no-death book fills the last chair in year 143. This book does not. A stranger seated at 45 dies at 80, thirty-five years later, and the pace replaces only one chair a year. Once deaths are as common as claims, the stock of held chairs stops growing. Year 400 lineal holds "
            f"{final['lineal']['claimed']}. Consolidate holds {final['consolidate']['claimed']}, lower, because children already sit and the parent's chair waits. Gini on the lineal book is {final['lineal']['gini']:.4f} largely because empty chairs are zeros in that average. The top spendable share is only {lineal_top:.4f}. Do not read the Gini as one purse. The published supply figures assume nobody dies. They are not a forecast of a realm that buries its holders.",
            "A pace written for empty chairs and patient strangers will not keep a town full if the town is mortal. The funeral has to be allowed to reseat the chair that morning.",
        ),
        finding(
            "a line that ends with nobody to hand the purse to",
            "FAIL" if final["lineal"]["escrow"] > 0 else "PASS",
            f"lineal escrow {final['lineal']['escrow'] / TH:.1f} Leaf at year 400, with retirement still 0",
            "a lineal purse always has a living heir to receive it",
            f"Under this age shape the heir sits at about 50, which is past the year a birth is recorded, so the line ends and {final['lineal']['escrow'] / TH:.1f} Leaf sits in escrow with no one to open it.",
            "Births are recorded when a holder turns 30. The founder's child is already born, sits when the founder dies, and is about 50 that morning. Fifty is past 30, and that heir was not a holder at 30, so no child of theirs was recorded. When they die, the purse has nowhere to go. It is not burned. It is escrow, "
            f"{final['lineal']['escrow'] / TH:.1f} Leaf by year 400. Commons has swept its dead purses into the commons jar instead: {final['commons']['commons'] / TH:.1f} Leaf. Both are protected. Neither is a living holder's to spend. The age numbers are a paper shape, not an SSA table. A different birth rule would keep the line alive. This one shows what a silent age rule does.",
            "If the heir is already grown when the chair opens, name the grandchild before the funeral. Otherwise the Leaf waits in a drawer that nobody's key fits.",
        ),
        finding(
            "eight deaths on one morning, one claim a year",
            "FAIL" if issued["consolidate"] != issued["lineal"] else "PASS",
            f"lineal and commons issued {issued['lineal'] / TH:.1f} Leaf; consolidate issued {issued['consolidate'] / TH:.1f} Leaf",
            "a cohort of deaths does not leave claimed chairs minting at the unclaimed rate",
            f"The founders all turn 80 in the same year. Lineal reseats those chairs that morning. Consolidate does not, and the book mints {(issued['lineal'] - issued['consolidate']) / TH:.1f} Leaf less by year 400.",
            "Eight founders are the same paper age, so eight chairs empty together. Under lineal the heir is waiting without a chair and sits that morning, and the chair never misses a claimed mint. Under consolidate the children were already seated, one a year, on the slow pace. The parent's chair has no seatless heir ready, and the pace refills only one empty chair a year. Those waiting chairs mint 0.5 into the locked pot instead of 1 into a purse. "
            f"Issued at year 400 is {issued['lineal'] / TH:.1f} Leaf for lineal and commons, and {issued['consolidate'] / TH:.1f} for consolidate. Claimed seats at year 400: lineal {final['lineal']['claimed']}, consolidate {final['consolidate']['claimed']}. The missing Leaf is not a burn. It is chairs that sat empty because the pace cannot bury eight people in one morning.",
            "If a whole cohort leaves on the same day, the heir should be allowed to sit that day. A pace of one new stranger a year is the wrong tool for a funeral.",
        ),
        finding(
            "the minor child's escrow",
            "PASS" if (
                accident["lineal"]["escrow"] == 0
                and                 accident["lineal"]["child_purse"] == 4 * TH
                and accident["commons"]["child_purse"] == 3 * TH
                and accident["commons"]["commons"] == TH
                and accident["lineal"]["locked_seat1"] == TH // 2
            ) else "FAIL",
            f"lineal child purse {accident['lineal']['child_purse'] / TH} Leaf, commons child purse {accident['commons']['child_purse'] / TH} Leaf, commons jar {accident['commons']['commons'] / TH} Leaf, locked {accident['lineal']['locked_seat1'] / TH} Leaf",
            "by the end of year 5 the lineal heir holds 4 Leaf and the commons heir holds 3, with half a Leaf locked and not granted",
            f"The child who waits from 15 to 16 ends year 5 with {accident['lineal']['child_purse'] / TH:.0f} Leaf if the purse follows them, and {accident['commons']['child_purse'] / TH:.0f} Leaf if it was swept to commons.",
            "The parent minted year 1 and died before year 2's mint, so 1 Leaf is the whole estate. It sits in escrow while the child is 15. The seat is offered in year 3, at 16, and years 3, 4, and 5 mint 1 Leaf each. Lineal purse at the end of year 5 is the parent's 1 plus those three mints, 4 Leaf. "
            f"Measured lineal purse {accident['lineal']['child_purse'] / TH:.0f} Leaf, escrow left {accident['lineal']['escrow'] / TH:.0f}. Commons purse {accident['commons']['child_purse'] / TH:.0f} Leaf, commons jar {accident['commons']['commons'] / TH:.0f} Leaf. Locked on seat 1 is {accident['lineal']['locked_seat1'] / TH:.1f} Leaf, the one waiting year at half a Leaf, and it was not granted. The child is seated: lineal seat {accident['lineal']['child_seat']}, commons seat {accident['commons']['child_seat']}. A 16-year-old heir does not wait.",
            "Tell the child what is in the purse on the day they sit. The waiting years in the locked pot are not part of that sentence.",
        ),
    ]
    # The minor-child prose guessed, then corrected with the measured figure. Keep the bar honest.
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 3,
        "title": "Inheritance books",
        "leaf_issued": 0,
        "world_leaf": 0,
        "calibration": points,
        "rules": {rule: rules[rule]["series"] for rule in rules},
        "accident": accident,
        "findings": findings,
        "next": "The bell is the other clock. A monthly sitting, a quorum that needs the President, and a 30-day delay do not name the same morning. The next layer times them.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 3 — Inheritance",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. The engine was not called.",
        "",
        "Ages are a paper shape: a holder dies at the start of the year they turn 80, a child is recorded when the holder turns 30, and a seat is offered at 16. That age gate is the coming of age.",
        "",
        payload["next"],
        "",
        "## Checks",
        "",
        "| Check | Measured | Result |",
        "| --- | --- | --- |",
    ]
    for item in payload["findings"]:
        lines.append(f"| {item['name']} | {item['measured']} | {item['result']} |")
    lines += ["", "## Year 400", "", "| Rule | Spendable Leaf | Protected Leaf | Richest purse | Top-1 share | Gini |", "| --- | ---: | ---: | ---: | ---: | ---: |"]
    for rule, series in payload["rules"].items():
        last = series[-1]
        lines.append(
            f"| {rule} | {last['spendable'] / TH:.1f} | {last['protected'] / TH:.1f} | {last['top_purse'] / TH:.1f} | {last['top_share']:.4f} | {last['gini']:.4f} |"
        )
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer3.json", payload)
    out = write_json("layer3.json", payload).with_name("layer3.md")
    out.write_text(render(payload))
    fails = sum(1 for item in payload["findings"] if item["result"] == "FAIL")
    print(f"SIMULATION layer 3 findings {len(payload['findings'])} fails {fails}")
    for rule, series in payload["rules"].items():
        last = series[-1]
        print(f"  {rule} spendable {last['spendable']/TH:.1f} top {last['top_purse']/TH:.1f} share {last['top_share']:.4f}")


if __name__ == "__main__":
    main()
