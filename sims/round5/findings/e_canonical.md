# Canonical request id

## Plain line

Lowercase the id and drop one trailing hyphen plus digits. The extra Leaf on `req-same-2` and `Req-same` goes to 0. `grant-1` and `grant-2` become one request. `req-same-b` still pays 1 Leaf.

## Fuller reading

An exact set leaves 2 extra Leaf. Casefold alone leaves 1 (`req-same-2`). Stripping a trailing hyphen and digits, without casefold, leaves 1 (`Req-same`). Doing both brings the extra to 0 whether the suffixed id arrives first or second. The border stays at 1 Leaf for that attack. The same key also treats `grant-1` and `grant-2` as one spend, so the second honest number does not post. `req-same-b` is not a digit suffix, so it still posts 1 extra Leaf. A key that also drops one trailing single letter brings that extra to 0, and `req-east` still posts apart from `req-west`. Stripping a whole trailing token does not map `req-same-2` onto `req-same`, and it folds the two towns into one key. The engine was not edited.

## Warm note

The two spellings stop spending twice. A numbered grant is the price of that key. A single letter on the end is the next crack, and it can be closed without gluing the east town to the west.
