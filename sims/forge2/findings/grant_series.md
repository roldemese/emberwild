# Numbered grants, kept apart

## Plain line

An issuer-assigned series keeps `grant-1` and `grant-2` as two spends. The extra Leaf on `req-same-2` and `Req-same` stays at 0.

## Fuller reading

The key has two doors. If the issuer registered the id in a series, the key is the series name plus the whole id, lowercased, number included. `grant-1` and `grant-2` in series `town-2027` both post, one Leaf each. `Grant-1` after `grant-1` does not post again. If the id was not registered, the key is the loose one: lowercase, and one trailing hyphen plus digits removed. `req-same`, `Req-same`, and `req-same-2` share that key, so the extra Leaf is 0. Without a series, `grant-1` and `grant-2` post once between them. The series is what makes the number real. The engine was not edited.

## Warm note

A number is a second grant only when someone whose job it is wrote both numbers down first. A suffix someone typed on a request is still the same request.
