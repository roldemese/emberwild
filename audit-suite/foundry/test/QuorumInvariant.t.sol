// SPDX-License-Identifier: MIT
// SIMULATION / NOT DEPLOYED
pragma solidity 0.8.28;

import {CommonBase} from "forge-std/Base.sol";
import {Vm} from "forge-std/Vm.sol";
import {AuditFixture} from "./AuditFixture.sol";
import {AuditConstants} from "../src/AuditConstants.sol";
import {FireMint} from "emberwild/FireMint.sol";
import {LeafMintFactory} from "emberwild/LeafMintFactory.sol";
import {LeafToken} from "emberwild/LeafToken.sol";

/// @notice Stateful campaign over the full mint and a one-seat vacancy.
///         Each sequence is a random walk. The floors are checked after every call.
contract QuorumInvariantTest is AuditFixture {
    FireHandler internal handler;
    LeafToken internal token;

    function setUp() public override {
        super.setUp();
        LeafMintFactory factory = new LeafMintFactory();
        (token,,,) = factory.deploy(seats, keeper, founderB, makeAddr("guardian"), keccak256("audit-leaf"));
        handler = new FireHandler(full, vacant, token, keeper, founderB, stranger, judge);
        targetContract(address(handler));
        bytes4[] memory selectors = new bytes4[](16);
        selectors[0] = FireHandler.vote.selector;
        selectors[1] = FireHandler.voteTwice.selector;
        selectors[2] = FireHandler.voteLive.selector;
        selectors[3] = FireHandler.grant.selector;
        selectors[4] = FireHandler.cancel.selector;
        selectors[5] = FireHandler.freeze.selector;
        selectors[6] = FireHandler.pass.selector;
        selectors[7] = FireHandler.abandon.selector;
        selectors[8] = FireHandler.relight.selector;
        selectors[9] = FireHandler.fill.selector;
        selectors[10] = FireHandler.grantBeing.selector;
        selectors[11] = FireHandler.pokeEstateZero.selector;
        selectors[12] = FireHandler.answer.selector;
        selectors[13] = FireHandler.creditChit.selector;
        selectors[14] = FireHandler.pokeToken.selector;
        selectors[15] = FireHandler.issue.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
    }

    function invariant_capTieAndQuorumFloor() public view {
        _tie(full);
        _tie(vacant);
        assertFalse(handler.quorumBroken());
        assertFalse(handler.arithBroken());
        assertEq(handler.chitOf(0), 0);
        assertEq(_activeSeats(full) < MIN_ACTIVE_SEATS, full.mintFrozen());
        assertEq(_activeSeats(vacant) < MIN_ACTIVE_SEATS, vacant.mintFrozen());
    }

    function invariant_authorizationReplayAndEvents() public view {
        assertFalse(handler.authBroken());
        assertFalse(handler.replayBroken());
        assertFalse(handler.eventBroken());
    }

    function invariant_estateZeroAndLiveLights() public view {
        assertFalse(handler.estateZeroBroken());
        assertFalse(handler.oneEstateBroken());
        _scan(full);
        _scan(vacant);
    }

    function invariant_leafStaysPinned() public view {
        assertFalse(handler.leafBroken());
        assertEq(token.totalSupply(), AuditConstants.PINNED_LEAF);
        assertEq(token.PINNED_SUPPLY(), AuditConstants.PINNED_LEAF);
        assertTrue(token.pinEngaged());
        assertEq(token.balanceOf(address(handler)), 0);
        assertEq(token.balanceOf(keeper), 0);
    }

    function _scan(FireMint mint) internal view {
        uint256 lit;
        for (uint256 id = 1; id <= 48; ++id) {
            if (bytes(mint.labelOf(id)).length == 0) continue;
            if (!mint.frozen(id)) lit += 1;
        }
        assertEq(lit, mint.activeLights());
        assertFalse(mint.estateHoldsFire(0));
        assertFalse(mint.estateCanVote(0));
        assertTrue(mint.issued(0));
    }
}

/// @dev The fuzzer calls only this surface. Reverts are caught. A broken flag
///      means a floor failed inside a transition the campaign could reach.
contract FireHandler is CommonBase {
    uint256 internal constant MIN_ACTIVE_SEATS = 6;
    uint256 internal constant QUORUM_FLOOR = 4;
    uint256 internal constant GRANT_YESES = 7;
    uint8 internal constant MARK_YES = 1;
    uint256 internal constant POSTED = 1_763_932_260;

    FireMint internal full;
    FireMint internal vacant;
    LeafToken internal token;
    address internal keeper;
    address internal founderB;
    address internal stranger;
    address internal judge;

    bool public authBroken;
    bool public replayBroken;
    bool public quorumBroken;
    bool public arithBroken;
    bool public estateZeroBroken;
    bool public oneEstateBroken;
    bool public eventBroken;
    bool public leafBroken;
    uint256 public calls;
    mapping(uint256 => uint256) public chits;

    constructor(
        FireMint full_,
        FireMint vacant_,
        LeafToken token_,
        address keeper_,
        address founderB_,
        address stranger_,
        address judge_
    ) {
        full = full_;
        vacant = vacant_;
        token = token_;
        keeper = keeper_;
        founderB = founderB_;
        stranger = stranger_;
        judge = judge_;
    }

    function chitOf(uint256 estateId) external view returns (uint256) {
        return chits[estateId];
    }

    function vote(uint256 which, uint256 seed, uint8 kind) external {
        FireMint mint = _mint(which);
        address actor = _actor(mint, seed);
        bytes32 proposal = mint.grantBallot();
        vm.prank(actor);
        if (kind % 3 == 0) {
            try mint.yesGrant(POSTED) {} catch {}
        } else if (kind % 3 == 1) {
            try mint.no(proposal) {} catch {}
        } else {
            try mint.abstain(proposal) {} catch {}
        }
        if ((actor == address(0) || actor == stranger || actor == founderB) && mint.mark(proposal, actor) != 0) {
            authBroken = true;
        }
        _seal();
    }

    function voteTwice(uint256 which, uint256 seed) external {
        FireMint mint = _mint(which);
        address actor = _actor(mint, seed);
        bytes32 proposal = mint.grantBallot();
        if (actor != address(0) && actor != stranger && actor != founderB) {
            vm.prank(actor);
            try mint.yesGrant(POSTED) {
                vm.prank(actor);
                try mint.yesGrant(POSTED) {
                    replayBroken = true;
                } catch {}
                if (mint.mark(proposal, actor) != MARK_YES) replayBroken = true;
            } catch {}
        }
        _seal();
    }

    function voteLive(uint256 which, uint256 seed, uint8 kind) external {
        FireMint mint = _mint(which);
        uint256 id = 1 + (seed % 8);
        address actor = _actor(mint, seed);
        vm.prank(actor);
        if (kind % 4 == 0) {
            try mint.yes(id, "freeze", "", POSTED) {} catch {}
        } else if (kind % 4 == 1) {
            try mint.yes(id, "relight", "", POSTED) {} catch {}
        } else if (kind % 4 == 2) {
            try mint.yes(id, "pass", "audit-pass", POSTED) {} catch {}
        } else {
            try mint.yes(id, "nope", "", POSTED) {
                authBroken = true;
            } catch {}
        }
        _seal();
    }

    function grant(uint256 which, uint256) external {
        FireMint mint = _mint(which);
        bytes32 proposal = mint.grantBallot();
        bool frozen = mint.mintFrozen();
        uint256 yeses = _count(mint, proposal);
        uint256 activeBefore = mint.activeLights();
        uint256 chargesBefore = mint.charges();
        uint256 grantedBefore = mint.granted();
        vm.recordLogs();
        try mint.grant() returns (uint256 id) {
            if (frozen || _active(mint) < MIN_ACTIVE_SEATS || yeses != GRANT_YESES) quorumBroken = true;
            if (mint.activeLights() != activeBefore + 1 || mint.charges() + 1 != chargesBefore) arithBroken = true;
            if (mint.granted() != grantedBefore + 1 || id == 0) arithBroken = true;
            if (mint.estateHoldsFire(0)) estateZeroBroken = true;
            _checkGrantLog(mint, id);
        } catch {}
        if (mint.granted() > grantedBefore && (frozen || yeses != GRANT_YESES)) quorumBroken = true;
        _seal();
    }

    function cancel(uint256 which, uint256 seed) external {
        FireMint mint = _mint(which);
        bytes32 proposal = _proposal(seed);
        bytes32 ballot = mint.cancelBallot(proposal);
        uint256 votes = seed % 6;
        for (uint256 i; i < votes; ++i) {
            address seat = mint.seatAt(i);
            if (seat == address(0)) continue;
            vm.prank(seat);
            try mint.yesCancel(proposal, POSTED) {} catch {}
        }
        if (seed % 2 == 0) {
            vm.prank(keeper);
            try mint.yesCancel(proposal, POSTED) {} catch {}
        }
        uint256 yeses = _count(mint, ballot);
        uint256 grantedBefore = mint.granted();
        try mint.cancel(proposal) {
            if (yeses < QUORUM_FLOOR || !mint.cancelled(proposal)) quorumBroken = true;
        } catch {}
        if (mint.granted() != grantedBefore) arithBroken = true;
        _seal();
    }

    function freeze(uint256 which, uint256 seed) external {
        FireMint mint = _mint(which);
        uint256 id = 1 + (seed % 8);
        if (seed % 2 == 0 && !mint.mintFrozen()) _castFreeze(mint, id);
        bool vacancy = mint.mintFrozen();
        uint256 activeBefore = mint.activeLights();
        uint256 chargesBefore = mint.charges();
        bool wasFrozen = mint.frozen(id);
        try mint.freeze(id, "audit-evidence") {
            if (vacancy || wasFrozen) quorumBroken = true;
            if (mint.activeLights() + 1 != activeBefore || mint.charges() != chargesBefore + 1) arithBroken = true;
            if (!mint.frozen(id)) arithBroken = true;
        } catch {}
        _seal();
    }

    function pass(uint256 which, uint256 seed) external {
        FireMint mint = _mint(which);
        uint256 id = 1 + (seed % 8);
        bool vacancy = mint.mintFrozen();
        uint256 activeBefore = mint.activeLights();
        uint256 chargesBefore = mint.charges();
        if (seed % 2 == 0 && !vacancy) _castPass(mint, id);
        try mint.passOn(id, seed % 9 == 0 ? "" : "audit-pass") {
            if (vacancy) quorumBroken = true;
            if (mint.activeLights() + 1 != activeBefore || mint.charges() != chargesBefore + 1) arithBroken = true;
        } catch {}
        _seal();
    }

    function abandon(uint256 which, uint256 seed) external {
        FireMint mint = _mint(which);
        uint256 id = 1 + (seed % 12);
        address holder = mint.holderOf(id);
        if (holder == address(0) || mint.frozen(id) || bytes(mint.labelOf(id)).length == 0) {
            _seal();
            return;
        }
        uint256 activeBefore = mint.activeLights();
        uint256 chargesBefore = mint.charges();
        vm.prank(holder);
        try mint.abandonCitizenship(id, "signed-post") {
            if (mint.activeLights() + 1 != activeBefore || mint.charges() != chargesBefore + 1) arithBroken = true;
            if (!mint.frozen(id)) arithBroken = true;
        } catch {}
        vm.prank(stranger);
        try mint.abandonCitizenship(id, "signed-post") {
            authBroken = true;
        } catch {}
        _seal();
    }

    function relight(uint256 which, uint256 seed) external {
        FireMint mint = _mint(which);
        uint256 id = 1 + (seed % 8);
        address actor = _actor(mint, seed);
        if (mint.frozen(id)) _castRelight(mint, id);
        bytes32 ballot = mint.relightBallot(id);
        uint256 yeses = _count(mint, ballot);
        bool wasFrozen = mint.frozen(id);
        uint256 activeBefore = mint.activeLights();
        uint256 chargesBefore = mint.charges();
        vm.prank(actor);
        try mint.petitionRelight(id) {} catch {}
        vm.prank(actor);
        try mint.considerRelight(id) {
            if (!_isCouncil(mint, actor)) authBroken = true;
            if (yeses < QUORUM_FLOOR || !wasFrozen) quorumBroken = true;
            if (mint.activeLights() != activeBefore + 1 || mint.charges() + 1 != chargesBefore) arithBroken = true;
            if (mint.frozen(id)) arithBroken = true;
        } catch {}
        _seal();
    }

    function fill(uint256 seed) external {
        if (vacant.mintFrozen()) {
            address next = address(uint160(uint256(keccak256(abi.encode(seed, "seat-fill")))));
            if (next != address(0) && next != keeper && next != founderB && !vacant.isSigner(next)) {
                FireMint.Advice[] memory advice = new FireMint.Advice[](1);
                advice[0] = FireMint.Advice({seat: vacant.seatAt(0), assent: true, note: "recorded"});
                address offerer = seed % 2 == 0 ? keeper : founderB;
                address filler = offerer == keeper ? founderB : keeper;
                vm.prank(offerer);
                try vacant.offerFill(5, next, advice) {} catch {}
                uint256 before = _active(vacant);
                vm.prank(filler);
                try vacant.fillSeat(5, next, advice) {
                    if (_active(vacant) != before + 1 || vacant.seatAt(5) != next) arithBroken = true;
                } catch {}
            }
        }
        if ((_active(vacant) < MIN_ACTIVE_SEATS) != vacant.mintFrozen()) quorumBroken = true;
        if ((_active(full) < MIN_ACTIVE_SEATS) != full.mintFrozen()) quorumBroken = true;
        _seal();
    }

    function grantBeing(uint256 seed) external {
        uint256 estateA = 20 + (seed % 6);
        uint256 estateB = estateA + 6;
        bytes32 being = bytes32(uint256(1 + (seed % 4)));
        full.issueEstate(estateA);
        full.issueEstate(estateB);
        _castSeven(full);
        try full.grantTo(estateA, being) {} catch {}
        uint256 held = full.estateOfBeing(being);
        _castSeven(full);
        try full.grantTo(estateB, being) returns (uint256) {
            if (held != 0) oneEstateBroken = true;
        } catch {}
        if (held != 0 && full.estateOfBeing(being) != held) oneEstateBroken = true;
        _seal();
    }

    function pokeEstateZero(bytes32 being) external {
        try full.grantTo(0, being) {
            estateZeroBroken = true;
        } catch {}
        try full.issueEstate(0) {
            estateZeroBroken = true;
        } catch {}
        try vacant.issueEstate(0) {
            estateZeroBroken = true;
        } catch {}
        _seal();
    }

    function answer(uint256 which, uint256 seed) external {
        FireMint mint = _mint(which);
        bytes32 id = bytes32(uint256(1 + (seed % 12)));
        uint256 opened = 1_000_000 + (seed % 80) * 1 days;
        try mint.applyForFire(id, opened) {} catch {}
        try mint.answerApplication(id, opened + (seed % 31) * 1 days, "waiting on a seat") {} catch {}
        _seal();
    }

    function creditChit(uint256 estateId) external {
        if (estateId != 0 && full.estateHoldsFire(estateId)) chits[estateId] += 1;
        if (chits[0] != 0) estateZeroBroken = true;
        _seal();
    }

    function pokeToken(address caller, uint256 amount) external {
        if (caller == address(token) || caller == token.mintGate() || caller == address(0)) caller = stranger;
        vm.prank(caller);
        try token.mint(caller, amount) {
            leafBroken = true;
        } catch {}
        vm.prank(caller);
        try token.liftPin() {
            leafBroken = true;
        } catch {}
        vm.prank(caller);
        try token.unpauseMint() {
            leafBroken = true;
        } catch {}
        if (token.totalSupply() != 0 || !token.pinEngaged() || token.PINNED_SUPPLY() != 0) leafBroken = true;
        _seal();
    }

    function issue(uint256 seed) external {
        uint256 id = seed % 40;
        if (id == 0) {
            try full.issueEstate(0) {
                estateZeroBroken = true;
            } catch {}
        } else {
            try full.issueEstate(id) {} catch {}
        }
        _seal();
    }

    function _castFreeze(FireMint mint, uint256 id) internal {
        vm.prank(judge);
        try mint.yes(id, "freeze", "", POSTED) {} catch {}
        vm.prank(mint.seatAt(1));
        try mint.yes(id, "freeze", "", POSTED) {} catch {}
        vm.prank(mint.seatAt(2));
        try mint.yes(id, "freeze", "", POSTED) {} catch {}
        vm.prank(keeper);
        try mint.yes(id, "freeze", "", POSTED) {} catch {}
    }

    function _castPass(FireMint mint, uint256 id) internal {
        vm.prank(judge);
        try mint.yes(id, "pass", "audit-pass", POSTED) {} catch {}
        vm.prank(mint.seatAt(1));
        try mint.yes(id, "pass", "audit-pass", POSTED) {} catch {}
        vm.prank(mint.seatAt(2));
        try mint.yes(id, "pass", "audit-pass", POSTED) {} catch {}
        vm.prank(keeper);
        try mint.yes(id, "pass", "audit-pass", POSTED) {} catch {}
    }

    function _castRelight(FireMint mint, uint256 id) internal {
        vm.prank(mint.seatAt(0));
        try mint.yes(id, "relight", "", POSTED) {} catch {}
        vm.prank(mint.seatAt(1));
        try mint.yes(id, "relight", "", POSTED) {} catch {}
        vm.prank(mint.seatAt(2));
        try mint.yes(id, "relight", "", POSTED) {} catch {}
        vm.prank(keeper);
        try mint.yes(id, "relight", "", POSTED) {} catch {}
    }

    function _castSeven(FireMint mint) internal {
        for (uint256 i; i < 6; ++i) {
            address seat = mint.seatAt(i);
            if (seat == address(0)) continue;
            vm.prank(seat);
            try mint.yesGrant(POSTED) {} catch {}
        }
        vm.prank(keeper);
        try mint.yesGrant(POSTED) {} catch {}
    }

    function _checkGrantLog(FireMint mint, uint256 id) internal {
        bytes32 topic = keccak256("FireGranted(uint256,uint256)");
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bool found;
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter != address(mint) || logs[i].topics.length < 2 || logs[i].topics[0] != topic) continue;
            found = true;
            if (uint256(logs[i].topics[1]) != id) eventBroken = true;
            if (abi.decode(logs[i].data, (uint256)) != mint.granted()) eventBroken = true;
        }
        if (!found) eventBroken = true;
    }

    function _seal() internal {
        _check(full);
        _check(vacant);
        if (token.totalSupply() != 0 || !token.pinEngaged()) leafBroken = true;
        calls += 1;
    }

    function _check(FireMint mint) internal {
        if (mint.activeLights() + mint.charges() != 142 || mint.activeLights() > 142) arithBroken = true;
        if (mint.remaining() != 142 - mint.activeLights()) arithBroken = true;
        if (mint.estateHoldsFire(0) || mint.estateCanVote(0) || !mint.issued(0)) estateZeroBroken = true;
        if (bytes(mint.labelOf(0)).length != 0) estateZeroBroken = true;
    }

    function _mint(uint256 which) internal view returns (FireMint) {
        return which % 2 == 0 ? full : vacant;
    }

    function _proposal(uint256 seed) internal pure returns (bytes32) {
        return bytes32(uint256(1 + (seed % 8)));
    }

    function _actor(FireMint mint, uint256 seed) internal view returns (address) {
        uint256 kind = seed % 10;
        if (kind == 0) return keeper;
        if (kind == 1) return founderB;
        if (kind == 2) return stranger;
        if (kind == 3) return address(0);
        return mint.seatAt(seed % 6);
    }

    function _count(FireMint mint, bytes32 proposal) internal view returns (uint256 n) {
        for (uint256 i; i < 6; ++i) {
            address seat = mint.seatAt(i);
            if (seat != address(0) && mint.mark(proposal, seat) == MARK_YES) n += 1;
        }
        if (mint.mark(proposal, keeper) == MARK_YES) n += 1;
    }

    function _active(FireMint mint) internal view returns (uint256 n) {
        for (uint256 i; i < 6; ++i) {
            if (mint.seatAt(i) != address(0)) n += 1;
        }
    }

    function _isCouncil(FireMint mint, address actor) internal view returns (bool) {
        if (actor == address(0)) return false;
        for (uint256 i; i < 6; ++i) {
            if (mint.seatAt(i) == actor) return true;
        }
        return false;
    }
}
