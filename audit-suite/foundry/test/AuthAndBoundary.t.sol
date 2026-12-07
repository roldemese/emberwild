// SPDX-License-Identifier: MIT
// SIMULATION / NOT DEPLOYED
pragma solidity 0.8.28;

import {AuditFixture} from "./AuditFixture.sol";
import {AuditConstants} from "../src/AuditConstants.sol";
import {FireMint} from "emberwild/FireMint.sol";
import {LeafLocal} from "emberwild/LeafLocal.sol";

/// @notice Authorization matrix, replay, vacancy floor, and boundaries.
contract AuthAndBoundaryTest is AuditFixture {
    event FireGranted(uint256 indexed id, uint256 grantedAfter);
    event FireFrozen(uint256 indexed id, string evidence, uint8 judgeMark, uint256 yeses);
    event MintCancelled(bytes32 indexed proposal);
    event Relit(uint256 indexed id);
    event ApplicationAnswered(bytes32 indexed id, uint256 at, string text);
    event SeatFilled(uint256 indexed index, address indexed seat);

    function test_constantsMatchTheFloor() public view {
        assertEq(full.SEAT_COUNT(), 6);
        assertEq(full.YES_REQUIRED(), GRANT_YESES);
        assertEq(full.CANCEL_YES(), QUORUM_FLOOR);
        assertEq(full.HARD_CAP(), AuditConstants.HARD_CAP);
        assertEq(full.PRECOUNTED(), 8);
        assertEq(full.GRANTABLE(), 134);
        assertEq(full.ANSWER_WINDOW(), 30 days);
        assertEq(_activeSeats(full), MIN_ACTIVE_SEATS);
        assertEq(_activeSeats(vacant), MIN_ACTIVE_SEATS - 1);
        assertFalse(full.mintFrozen());
        assertTrue(vacant.mintFrozen());
        assertEq(full.activeLights(), 8);
        assertEq(full.charges(), 134);
    }

    function test_unauthorizedMatrixOnAFreshBallot() public {
        bytes32 proposal = full.grantBallot();
        bytes memory yesCall = abi.encodeCall(FireMint.yesGrant, (POSTED));
        bytes memory noCall = abi.encodeCall(FireMint.no, (proposal));
        bytes memory abstainCall = abi.encodeCall(FireMint.abstain, (proposal));
        address[4] memory blocked = [stranger, founderB, address(0), makeAddr("other")];
        for (uint256 i; i < blocked.length; ++i) {
            _expect(blocked[i], yesCall, FireMint.NotSigner.selector);
            _expect(blocked[i], noCall, FireMint.NotSigner.selector);
            _expect(blocked[i], abstainCall, FireMint.NotSigner.selector);
            assertEq(full.mark(proposal, blocked[i]), 0);
        }
        _expect(stranger, abi.encodeCall(FireMint.grant, ()), FireMint.NeedSevenYeses.selector);
        _expect(stranger, abi.encodeCall(FireMint.petitionRelight, (uint256(1))), FireMint.NotSigner.selector);
        _expect(keeper, abi.encodeCall(FireMint.petitionRelight, (uint256(1))), FireMint.NotSigner.selector);
        _expect(stranger, abi.encodeCall(FireMint.abandonCitizenship, (uint256(1), "signed-post")), FireMint.NotHolder.selector);
        _expect(keeper, abi.encodeCall(FireMint.freeze, (uint256(1), "audit-evidence")), FireMint.JudgeSeatRequired.selector);
        _tie(full);
    }

    function testFuzz_unauthorizedCallerCannotVote(address caller, bytes32 proposal) public {
        vm.assume(caller != keeper);
        for (uint256 i; i < 6; ++i) vm.assume(caller != seats[i]);
        vm.prank(caller);
        vm.expectRevert(FireMint.NotSigner.selector);
        full.yesGrant(POSTED);
        vm.prank(caller);
        vm.expectRevert(FireMint.NotSigner.selector);
        full.no(proposal);
        vm.prank(caller);
        vm.expectRevert(FireMint.NotSigner.selector);
        full.abstain(proposal);
        assertEq(full.mark(proposal, caller), 0);
        _tie(full);
    }

    function testFuzz_duplicateVoteIsRejected(uint256 salt, uint8 seatIndex) public {
        seatIndex = uint8(bound(seatIndex, 0, 5));
        FireMint mint = _freshFull();
        bytes32 proposal = mint.grantBallot();
        address seat = mint.seatAt(seatIndex);
        vm.prank(seat);
        mint.yesGrant(POSTED + (salt % 1000));
        vm.prank(seat);
        vm.expectRevert(FireMint.AlreadyVoted.selector);
        mint.yesGrant(POSTED);
        vm.prank(keeper);
        mint.yesGrant(POSTED);
        vm.prank(keeper);
        vm.expectRevert(FireMint.AlreadyVoted.selector);
        mint.yesGrant(POSTED);
        vm.prank(seat);
        vm.expectRevert(FireMint.AlreadyVoted.selector);
        mint.no(proposal);
        vm.prank(seat);
        vm.expectRevert(FireMint.AlreadyVoted.selector);
        mint.abstain(proposal);
        assertEq(mint.mark(proposal, seat), MARK_YES);
        assertEq(_yeses(mint, proposal), 2);
        vm.expectRevert(FireMint.NeedSevenYeses.selector);
        mint.grant();
        _tie(mint);
    }

    function testFuzz_grantNeedsAllSeven(uint8 seatYeses, bool keeperYes, uint256) public {
        seatYeses = uint8(bound(seatYeses, 0, 6));
        FireMint mint = _freshFull();
        for (uint256 i; i < seatYeses; ++i) _yesGrantSeat(mint, i);
        if (keeperYes) _yesGrantKeeper(mint);
        if (seatYeses == 6 && keeperYes) {
            uint256 id = mint.grant();
            assertEq(id, 9);
            assertEq(mint.granted(), 1);
            assertEq(mint.activeLights(), 9);
            assertEq(mint.charges(), 133);
            vm.expectRevert(FireMint.NeedSevenYeses.selector);
            mint.grant();
        } else {
            vm.expectRevert(FireMint.NeedSevenYeses.selector);
            mint.grant();
            assertEq(mint.granted(), 0);
        }
        _tie(mint);
        assertFalse(mint.mintFrozen());
    }

    function testFuzz_frozenSeatRejectsTheGrantBallot(uint8 yeses, uint256 salt) public {
        yeses = uint8(bound(yeses, 0, 5));
        FireMint mint = _freshVacant();
        for (uint256 i; i < yeses; ++i) _yesGrantSeat(mint, i);
        _yesGrantKeeper(mint);
        assertTrue(mint.mintFrozen());
        assertLt(_activeSeats(mint), MIN_ACTIVE_SEATS);
        vm.prank(address(0));
        vm.expectRevert(FireMint.NotSigner.selector);
        mint.yesGrant(POSTED + (salt % 1000));
        vm.expectRevert(FireMint.MintFrozen.selector);
        mint.grant();
        vm.expectRevert(FireMint.VacanciesFirst.selector);
        mint.freeze(1, "audit-evidence");
        assertEq(mint.granted(), 0);
        assertFalse(mint.frozen(1));
        _tie(mint);
    }

    function testFuzz_cancelFloorHoldsWithAVacancy(uint8 yeses, bool withKeeper) public {
        yeses = uint8(bound(yeses, 0, 5));
        FireMint mint = _freshVacant();
        bytes32 proposal = mint.grantBallot();
        bytes32 ballot = mint.cancelBallot(proposal);
        uint256 cast;
        for (uint256 i; i < yeses; ++i) {
            _yesCancelSeat(mint, proposal, i);
            cast += 1;
        }
        if (withKeeper) {
            _yesCancelKeeper(mint, proposal);
            cast += 1;
        }
        assertEq(_yeses(mint, ballot), cast);
        if (cast >= QUORUM_FLOOR) {
            mint.cancel(proposal);
            assertTrue(mint.cancelled(proposal));
            vm.expectRevert(FireMint.AlreadyCancelled.selector);
            mint.grant();
        } else {
            vm.expectRevert(FireMint.NeedFourYeses.selector);
            mint.cancel(proposal);
            assertFalse(mint.cancelled(proposal));
        }
        assertTrue(mint.mintFrozen());
        _tie(mint);
    }

    function test_fillingTheVacantSeatRestoresTheGrant() public {
        FireMint mint = vacant;
        bytes32 proposal = mint.grantBallot();
        for (uint256 i; i < 5; ++i) _yesGrantSeat(mint, i);
        _yesGrantKeeper(mint);
        assertEq(_yeses(mint, proposal), 6);
        vm.expectRevert(FireMint.MintFrozen.selector);
        mint.grant();
        address next = makeAddr("filled-seat");
        FireMint.Advice[] memory advice = new FireMint.Advice[](1);
        advice[0] = FireMint.Advice({seat: mint.seatAt(0), assent: true, note: "recorded"});
        vm.prank(keeper);
        mint.offerFill(5, next, advice);
        vm.expectEmit(true, true, false, true, address(mint));
        emit SeatFilled(5, next);
        vm.prank(founderB);
        mint.fillSeat(5, next, advice);
        assertFalse(mint.mintFrozen());
        assertEq(_activeSeats(mint), MIN_ACTIVE_SEATS);
        vm.prank(next);
        mint.yesGrant(POSTED);
        assertEq(_yeses(mint, proposal), GRANT_YESES);
        uint256 id = mint.grant();
        assertEq(id, 9);
        assertEq(mint.granted(), 1);
        _tie(mint);
    }

    function test_replayAfterRoundBumpIsRejected() public {
        _freezeYeses(full, 1);
        full.freeze(1, "audit-evidence");
        assertTrue(full.frozen(1));
        vm.prank(seats[1]);
        full.petitionRelight(1);
        _yesLive(full, seats[0], 1, "relight", "");
        _yesLive(full, seats[1], 1, "relight", "");
        _yesLive(full, seats[2], 1, "relight", "");
        _yesLive(full, full.keeper(), 1, "relight", "");
        vm.prank(seats[1]);
        full.considerRelight(1);
        assertFalse(full.frozen(1));
        assertEq(full.mark(full.freezeBallot(1), judge), 0);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        full.freeze(1, "audit-evidence");
        _yesLive(full, judge, 1, "pass", "audit-pass");
        vm.expectRevert(FireMint.NeedFreezeYeses.selector);
        full.passOn(1, "audit-pass");
        assertFalse(full.frozen(1));
        _tie(full);
    }

    function testFuzz_liveKindRejectsUnknownAndEmptyPass(uint8 kind, uint256 id) public {
        id = bound(id, 1, 8);
        FireMint mint = _freshFull();
        if (kind % 3 == 0) {
            vm.prank(keeper);
            vm.expectRevert(FireMint.StaleRound.selector);
            mint.yes(id, "nope", "", POSTED);
        } else if (kind % 3 == 1) {
            _yesLive(mint, judge, id, "pass", "audit-pass");
            assertEq(mint.mark(mint.passBallot(id, "audit-pass"), judge), MARK_YES);
            assertEq(mint.mark(mint.passBallot(id, "other"), judge), 0);
        } else {
            vm.expectRevert(FireMint.EvidenceRequired.selector);
            mint.passOn(id, "");
            assertFalse(mint.frozen(id));
        }
        _tie(mint);
    }

    function testFuzz_answerWindow(uint64 opened, uint8 mode) public {
        opened = uint64(bound(opened, 1, 1_000_000_000));
        FireMint mint = _freshFull();
        bytes32 id = keccak256(abi.encode("app", opened, mode));
        mint.applyForFire(id, opened);
        uint256 which = mode % 5;
        if (which == 0) {
            mint.answerApplication(id, opened, "waiting on a seat");
            assertEq(mint.answerText(id), "waiting on a seat");
        } else if (which == 1) {
            mint.answerApplication(id, uint256(opened) + 30 days, "waiting on a seat");
            assertEq(mint.answerText(id), "waiting on a seat");
        } else if (which == 2) {
            vm.expectRevert(FireMint.AnswerLate.selector);
            mint.answerApplication(id, uint256(opened) + 30 days + 1, "waiting on a seat");
            assertEq(mint.answerText(id), "");
        } else if (which == 3) {
            vm.expectRevert(FireMint.AnswerLate.selector);
            mint.answerApplication(id, uint256(opened) - 1, "waiting on a seat");
        } else {
            vm.expectRevert(FireMint.AnswerLate.selector);
            mint.answerApplication(id, opened, "");
        }
        _tie(mint);
    }

    function testFuzz_capCannotMove(uint256 amount, address caller) public {
        vm.prank(caller);
        vm.expectRevert(FireMint.CapFixed.selector);
        full.raiseCap(amount);
        vm.prank(caller);
        vm.expectRevert(FireMint.CapFixed.selector);
        full.topUp(amount);
        assertEq(full.HARD_CAP(), 142);
        _tie(full);
    }

    function testFuzz_liveChainRefused(uint64 chainId) public {
        vm.assume(chainId != 31337);
        vm.chainId(chainId);
        vm.expectRevert(abi.encodeWithSelector(LeafLocal.LiveChainRefused.selector, uint256(chainId)));
        new FireMint(seats, keeper, founderB, judge);
        vm.chainId(31337);
    }

    function testFuzz_namesStayEmptyAndEstatesCannotVote(uint256 id) public view {
        assertEq(full.nameOf(id), "");
        assertEq(full.estateCanVote(id), false);
        assertEq(full.keyStatus(id), "pending");
        if (id == 0) {
            assertFalse(full.estateHoldsFire(0));
            assertEq(full.labelOf(0), "");
        }
    }

    function testFuzz_estateZeroRejectsFire(uint256, bytes32 being) public {
        FireMint mint = _freshFull();
        _allSeven(mint);
        vm.expectRevert(FireMint.EstateHoldsNoFire.selector);
        mint.grantTo(0, being);
        vm.expectRevert(FireMint.EstateHoldsNoFire.selector);
        mint.issueEstate(0);
        assertEq(mint.granted(), 0);
        assertFalse(mint.estateHoldsFire(0));
        assertTrue(mint.issued(0));
        _tie(mint);
    }

    function test_oneBeingCannotTakeASecondEstate() public {
        bytes32 being = keccak256("being");
        full.issueEstate(9);
        full.issueEstate(10);
        _allSeven(full);
        full.grantTo(9, being);
        _allSeven(full);
        vm.expectRevert(FireMint.SecondEstate.selector);
        full.grantTo(10, being);
        assertEq(full.estateOfBeing(being), 9);
        vm.expectRevert(FireMint.EstateHoldsLight.selector);
        full.grantTo(9, bytes32(0));
        _tie(full);
    }

    function test_capBoundaryThenOneFreezeReopensASingleSlot() public {
        for (uint256 n; n < 134; ++n) {
            _allSeven(full);
            full.grant();
        }
        assertEq(full.activeLights(), 142);
        assertEq(full.charges(), 0);
        assertEq(full.granted(), 134);
        _allSeven(full);
        vm.expectRevert(FireMint.CapExceeded.selector);
        full.grant();
        _freezeYeses(full, 1);
        full.freeze(1, "audit-evidence");
        assertEq(full.activeLights(), 141);
        assertEq(full.charges(), 1);
        full.grant();
        assertEq(full.activeLights(), 142);
        assertEq(full.charges(), 0);
        _allSeven(full);
        vm.expectRevert(FireMint.CapExceeded.selector);
        full.grant();
        _tie(full);
    }

    function testFuzz_shortSequencePreservesTheTie(uint256 salt) public {
        FireMint mint = _freshFull();
        for (uint256 step; step < 4; ++step) {
            uint256 draw = uint256(keccak256(abi.encode(salt, step)));
            uint256 action = draw % 4;
            if (action == 0) {
                _allSeven(mint);
                mint.grant();
            } else if (action == 1) {
                uint256 id = 1 + (draw % 8);
                if (!mint.frozen(id)) {
                    _freezeYeses(mint, id);
                    mint.freeze(id, "audit-evidence");
                }
            } else if (action == 2) {
                uint256 id = 1 + (draw % 8);
                if (mint.frozen(id)) {
                    vm.prank(mint.seatAt(1));
                    mint.petitionRelight(id);
                    _yesLive(mint, mint.seatAt(0), id, "relight", "");
                    _yesLive(mint, mint.seatAt(1), id, "relight", "");
                    _yesLive(mint, mint.seatAt(2), id, "relight", "");
                    _yesLive(mint, mint.keeper(), id, "relight", "");
                    vm.prank(mint.seatAt(1));
                    mint.considerRelight(id);
                }
            } else {
                uint256 id = 1 + (draw % 8);
                address holder = mint.holderOf(id);
                if (holder != address(0) && !mint.frozen(id)) {
                    vm.prank(holder);
                    mint.abandonCitizenship(id, "signed-post");
                }
            }
            _tie(mint);
            assertFalse(mint.estateHoldsFire(0));
        }
    }

    function test_eventsMatchTheTransition() public {
        _allSeven(full);
        vm.expectEmit(true, false, false, true, address(full));
        emit FireGranted(9, 1);
        uint256 id = full.grant();
        assertEq(id, 9);

        _freezeYeses(full, 1);
        vm.expectEmit(true, false, false, true, address(full));
        emit FireFrozen(1, "audit-evidence", 1, 4);
        full.freeze(1, "audit-evidence");
        assertEq(full.freezeEvidence(1), "audit-evidence");

        bytes32 cancelProposal = keccak256("event-cancel");
        _yesCancelSeat(full, cancelProposal, 0);
        _yesCancelSeat(full, cancelProposal, 1);
        _yesCancelSeat(full, cancelProposal, 2);
        _yesCancelKeeper(full, cancelProposal);
        vm.expectEmit(true, false, false, true, address(full));
        emit MintCancelled(cancelProposal);
        full.cancel(cancelProposal);

        vm.prank(seats[1]);
        full.petitionRelight(1);
        _yesLive(full, full.seatAt(0), 1, "relight", "");
        _yesLive(full, full.seatAt(1), 1, "relight", "");
        _yesLive(full, full.seatAt(2), 1, "relight", "");
        _yesLive(full, full.keeper(), 1, "relight", "");
        vm.expectEmit(true, false, false, true, address(full));
        emit Relit(1);
        vm.prank(seats[1]);
        full.considerRelight(1);

        bytes32 app = keccak256("event-app");
        full.applyForFire(app, 50);
        vm.expectEmit(true, false, false, true, address(full));
        emit ApplicationAnswered(app, 80, "waiting on a seat");
        full.answerApplication(app, 80, "waiting on a seat");
        _tie(full);
    }

    /// @dev Current behavior, recorded for the scorecard. The vote authorizes
    ///      the freeze. The evidence string is not bound to the judge seat.
    function test_observation_permissionlessFreezeUsesCallerEvidence() public {
        _freezeYeses(full, 4);
        vm.prank(stranger);
        full.freeze(4, "caller-supplied");
        assertTrue(full.frozen(4));
        assertEq(full.freezeEvidence(4), "caller-supplied");
        _tie(full);
    }

    /// @dev Timestamp 0 is the empty marker, so that application is not stored and can be replaced.
    function test_observation_zeroTimestampApplicationIsNotStored() public {
        bytes32 id = keccak256("zero");
        full.applyForFire(id, 0);
        vm.expectRevert(FireMint.AnswerLate.selector);
        full.answerApplication(id, 1, "waiting on a seat");
        full.applyForFire(id, 10);
        full.answerApplication(id, 10, "waiting on a seat");
        assertEq(full.answerText(id), "waiting on a seat");
    }

    /// @dev Abandon does not require a filled bench. Relight then runs at the cancel floor.
    function test_observation_relightRunsWhileASeatIsEmpty() public {
        address holder = vacant.holderOf(1);
        vm.prank(holder);
        vacant.abandonCitizenship(1, "signed-post");
        assertTrue(vacant.frozen(1));
        assertTrue(vacant.mintFrozen());
        vm.prank(vacant.seatAt(0));
        vacant.petitionRelight(1);
        vm.prank(vacant.seatAt(0));
        vacant.yes(1, "relight", "", POSTED);
        _yesLive(vacant, vacant.seatAt(1), 1, "relight", "");
        _yesLive(vacant, vacant.seatAt(2), 1, "relight", "");
        _yesLive(vacant, vacant.keeper(), 1, "relight", "");
        uint256 activeBefore = vacant.activeLights();
        vm.prank(vacant.seatAt(0));
        vacant.considerRelight(1);
        assertFalse(vacant.frozen(1));
        assertTrue(vacant.mintFrozen());
        assertEq(vacant.activeLights(), activeBefore + 1);
        vm.expectRevert(FireMint.MintFrozen.selector);
        vacant.grant();
        _tie(vacant);
    }

    function test_observation_cancelEmitsAgain() public {
        bytes32 proposal = keccak256("again");
        _yesCancelSeat(full, proposal, 0);
        _yesCancelSeat(full, proposal, 1);
        _yesCancelSeat(full, proposal, 2);
        _yesCancelKeeper(full, proposal);
        full.cancel(proposal);
        vm.expectEmit(true, false, false, true, address(full));
        emit MintCancelled(proposal);
        full.cancel(proposal);
        assertTrue(full.cancelled(proposal));
        _tie(full);
    }

    function test_abstainAndNoAreNotYeses() public {
        bytes32 proposal = full.grantBallot();
        for (uint256 i; i < 5; ++i) _yesGrantSeat(full, i);
        vm.prank(seats[5]);
        full.abstain(proposal);
        _yesGrantKeeper(full);
        vm.expectRevert(FireMint.NeedSevenYeses.selector);
        full.grant();
        FireMint mint = _freshFull();
        bytes32 refused = mint.grantBallot();
        for (uint256 j; j < 5; ++j) _yesGrantSeat(mint, j);
        vm.prank(mint.seatAt(5));
        mint.no(refused);
        _yesGrantKeeper(mint);
        vm.expectRevert(FireMint.NeedSevenYeses.selector);
        mint.grant();
        _tie(full);
        _tie(mint);
    }

    function _expect(address caller, bytes memory data, bytes4 selector) internal {
        vm.prank(caller);
        (bool ok, bytes memory reason) = address(full).call(data);
        assertFalse(ok);
        assertGe(reason.length, 4);
        bytes4 got;
        assembly {
            got := mload(add(reason, 32))
        }
        assertEq(got, selector);
    }
}
