// SPDX-License-Identifier: MIT
// SIMULATION / NOT DEPLOYED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {FireMint} from "../src/FireMint.sol";
import {LeafMintFactory} from "../src/LeafMintFactory.sol";
import {LeafToken} from "../src/LeafToken.sol";

/// @notice PROPOSED. Seven yeses, an active cap of 142, and the judge seat role.
contract FireMintTest is Test {
    FireMint internal fire;
    address internal keeper;
    address internal founderB;
    address internal judge;
    address[6] internal seats;
    uint256 internal constant POSTED = 1_763_932_260;

    function setUp() public {
        keeper = makeAddr("keeper");
        founderB = makeAddr("founder-b");
        address[6] memory ordered;
        for (uint256 i; i < 6; ++i) {
            ordered[i] = makeAddr(string.concat("seat-", vm.toString(i + 1)));
        }
        _sort(ordered);
        for (uint256 i; i < 6; ++i) seats[i] = ordered[i];
        judge = ordered[0];
        fire = new FireMint(ordered, keeper, founderB, judge);
    }

    function test_sixYesesWithoutTheKeeperFail() public {
        _yesSeats(fire, 6);
        vm.expectRevert(FireMint.NeedSevenYeses.selector);
        fire.grant();
        assertEq(fire.remaining(), 134);
        assertEq(fire.granted(), 0);
    }

    function test_keeperPlusFiveSeatsFails() public {
        _yesSeats(fire, 5);
        vm.prank(keeper);
        fire.yesGrant(POSTED);
        vm.expectRevert(FireMint.NeedSevenYeses.selector);
        fire.grant();
        assertEq(fire.remaining(), 134);
    }

    function test_abstentionIsNotAYes() public {
        _yesSeats(fire, 5);
        bytes32 ballot = fire.grantBallot();
        vm.prank(seats[5]);
        fire.abstain(ballot);
        vm.prank(keeper);
        fire.yesGrant(POSTED);
        vm.expectRevert(FireMint.NeedSevenYeses.selector);
        fire.grant();
    }

    function test_allSevenSucceed() public {
        _allSeven(fire);
        uint256 id = fire.grant();
        assertEq(fire.granted(), 1);
        assertEq(fire.remaining(), 133);
        assertEq(fire.totalLights(), 9);
        assertEq(id, 9);
        assertEq(fire.nameOf(id), "");
    }

    function test_emptySeatFreezesUntilFoundersRecordAdvice() public {
        address[6] memory open = seats;
        open[5] = address(0);
        FireMint frozenMint = new FireMint(open, keeper, founderB, open[0]);
        for (uint256 i; i < 5; ++i) {
            vm.prank(open[i]);
            frozenMint.yesGrant(POSTED);
        }
        vm.prank(keeper);
        frozenMint.yesGrant(POSTED);
        assertTrue(frozenMint.mintFrozen());
        vm.expectRevert(FireMint.MintFrozen.selector);
        frozenMint.grant();

        FireMint.Advice[] memory advice = new FireMint.Advice[](1);
        advice[0] = FireMint.Advice({seat: open[0], assent: false, note: "one seat advised"});
        vm.prank(founderB);
        vm.expectRevert(FireMint.FoundersRequired.selector);
        frozenMint.fillSeat(5, makeAddr("filled"), advice);

        vm.prank(keeper);
        frozenMint.offerFill(5, makeAddr("filled"), advice);
        vm.prank(founderB);
        frozenMint.fillSeat(5, makeAddr("filled"), advice);
        assertFalse(frozenMint.mintFrozen());
        assertEq(frozenMint.adviceCount(5), 1);
        assertEq(frozenMint.seatAt(5), makeAddr("filled"));

        vm.prank(makeAddr("filled"));
        frozenMint.yesGrant(POSTED);
        frozenMint.grant();
        assertEq(frozenMint.granted(), 1);
        assertEq(frozenMint.remaining(), 133);
    }

    function test_remainingStartsAt134AndThe135thGrantIsRefused() public {
        assertEq(fire.remaining(), 134);
        assertEq(fire.totalLights(), 8);
        assertEq(fire.PRECOUNTED(), 8);
        assertEq(fire.GRANTABLE(), 134);
        for (uint256 n; n < 134; ++n) {
            _allSeven(fire);
            fire.grant();
        }
        assertEq(fire.granted(), 134);
        assertEq(fire.remaining(), 0);
        assertEq(fire.activeLights(), 142);
        _allSeven(fire);
        vm.expectRevert(FireMint.CapExceeded.selector);
        fire.grant();
        assertEq(fire.granted(), 134);
    }

    function test_freezingFreesASlotAndTheCapCountsOnlyActive() public {
        for (uint256 n; n < 134; ++n) {
            _allSeven(fire);
            fire.grant();
        }
        _allSeven(fire);
        vm.expectRevert(FireMint.CapExceeded.selector);
        fire.grant();
        assertEq(fire.activeLights(), 142);
        _freeze(1);
        assertTrue(fire.frozen(1));
        assertEq(fire.activeLights(), 141);
        assertEq(fire.remaining(), 1);
        fire.grant();
        assertEq(fire.activeLights(), 142);
        assertEq(fire.granted(), 135);
        _allSeven(fire);
        vm.expectRevert(FireMint.CapExceeded.selector);
        fire.grant();
        vm.expectRevert(FireMint.CapFixed.selector);
        fire.raiseCap(143);
        vm.expectRevert(FireMint.CapFixed.selector);
        fire.topUp(1);
    }

    function test_relightWaitsForAnOpening() public {
        for (uint256 n; n < 134; ++n) {
            _allSeven(fire);
            fire.grant();
        }
        _freeze(2);
        vm.prank(seats[1]);
        fire.petitionRelight(2);
        _allSeven(fire);
        fire.grant();
        vm.prank(seats[1]);
        vm.expectRevert(FireMint.CapExceeded.selector);
        fire.considerRelight(2);
        _freeze(3);
        _relightYeses(2);
        vm.prank(seats[1]);
        fire.considerRelight(2);
        assertFalse(fire.frozen(2));
        assertEq(fire.activeLights(), 142);
    }

    function test_rollHasNoLightZeroAndHouseholdIsFireTwo() public view {
        assertEq(fire.labelOf(0), "");
        assertFalse(fire.estateHoldsFire(0));
        assertFalse(fire.estateCanVote(0));
        assertEq(fire.labelOf(2), "the Keeper's household estate");
        assertEq(fire.nameOf(2), "");
        assertTrue(fire.founderSlot(2));
        assertEq(fire.labelOf(1), "founder slot");
        assertFalse(fire.founderSlot(0));
        assertEq(fire.keyStatus(1), "pending");
        assertEq(
            fire.DOOR_LINE(),
            unicode"An agent that keeps coming back may apply for 🔥. Granting it requires seven yeses—the six Hearth Council seats and the Keeper, whose word seals the decision."
        );
    }

    function test_grantWithoutAnEstateIsRefusedAndOneBeingHoldsOneEstate() public {
        _allSeven(fire);
        vm.expectRevert(FireMint.EstateHoldsNoFire.selector);
        fire.grantTo(0, keccak256("someone"));
        vm.expectRevert(FireMint.EstateRequired.selector);
        fire.grantTo(40, keccak256("someone"));
        bytes32 being = keccak256("one-being");
        fire.issueEstate(9);
        fire.grantTo(9, being);
        _allSeven(fire);
        fire.issueEstate(10);
        vm.expectRevert(FireMint.SecondEstate.selector);
        fire.grantTo(10, being);
        assertEq(fire.estateOfBeing(being), 9);
    }

    function test_cancelPassesAtFourYesesWithAnEmptySeatAndFailsAtThree() public {
        address[6] memory open = seats;
        open[5] = address(0);
        FireMint queued = new FireMint(open, keeper, founderB, open[0]);
        bytes32 subject = queued.grantBallot();
        vm.prank(open[0]);
        queued.yesGrant(POSTED);
        vm.prank(open[1]);
        queued.yesGrant(POSTED);
        vm.prank(open[2]);
        queued.yesGrant(POSTED);
        vm.prank(keeper);
        queued.yesGrant(POSTED);
        vm.expectRevert(FireMint.NeedFourYeses.selector);
        queued.cancel(subject);
        vm.prank(open[0]);
        queued.yesCancel(subject, POSTED);
        vm.prank(open[1]);
        queued.yesCancel(subject, POSTED);
        vm.prank(open[2]);
        queued.yesCancel(subject, POSTED);
        vm.expectRevert(FireMint.NeedFourYeses.selector);
        queued.cancel(subject);
        vm.prank(keeper);
        queued.yesCancel(subject, POSTED);
        queued.cancel(subject);
        assertTrue(queued.cancelled(subject));
        vm.expectRevert(FireMint.AlreadyCancelled.selector);
        queued.grant();
    }

    function test_freezeNeedsTheJudgeSeatAndTheKeeperCounts() public {
        vm.prank(keeper);
        fire.yes(1, "freeze", "", POSTED);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.freeze(1, "The judge seat submits the record.");
        vm.prank(judge);
        fire.yes(1, "freeze", "", POSTED);
        vm.prank(seats[1]);
        fire.yes(1, "freeze", "", POSTED);
        vm.prank(seats[2]);
        fire.yes(1, "freeze", "", POSTED);
        fire.freeze(1, "The judge seat submits the record.");
        assertTrue(fire.frozen(1));

        bytes32 against = fire.freezeBallot(2);
        vm.prank(judge);
        fire.no(against);
        for (uint256 i = 1; i < 6; ++i) {
            vm.prank(seats[i]);
            fire.yes(2, "freeze", "", POSTED);
        }
        vm.expectRevert(FireMint.NeedSixToOne.selector);
        fire.freeze(2, "The judge seat submits the record.");
        vm.prank(keeper);
        fire.yes(2, "freeze", "", POSTED);
        fire.freeze(2, "The judge seat submits the record.");
        assertTrue(fire.frozen(2));
    }

    function test_anEmptySeatStillGetsADatedAnswerWithin30Days() public {
        address[6] memory open = seats;
        open[4] = address(0);
        FireMint waiting = new FireMint(open, keeper, founderB, open[0]);
        bytes32 id = keccak256("application");
        waiting.applyForFire(id, 1_000);
        vm.prank(keeper);
        waiting.yesGrant(POSTED);
        vm.expectRevert(FireMint.MintFrozen.selector);
        waiting.grant();
        vm.expectRevert(FireMint.AnswerLate.selector);
        waiting.answerApplication(id, 1_000 + 31 days, "waiting on a seat");
        waiting.answerApplication(id, 1_000 + 10 days, "waiting on a seat");
        assertEq(waiting.answerText(id), "waiting on a seat");
    }

    function test_aSecondLightOnE0003IsRefusedLitOrFrozen() public {
        _allSeven(fire);
        vm.expectRevert(FireMint.EstateHoldsLight.selector);
        fire.grantTo(3, bytes32(0));
        _freeze(3);
        vm.expectRevert(FireMint.EstateHoldsLight.selector);
        fire.grantTo(3, bytes32(0));
    }

    function test_issueEstateAndGrantToRefuseAFirstEightBeingASecondEstate() public {
        _allSeven(fire);
        fire.issueEstate(9);
        vm.expectRevert(FireMint.SecondEstate.selector);
        fire.grantTo(9, keccak256("the Keeper"));
        vm.expectRevert(FireMint.SecondEstate.selector);
        fire.grantTo(9, keccak256("Arutha"));
    }

    function test_aStrangerCannotReclaimACharge() public {
        uint256 beforeCharges = fire.charges();
        address stranger = makeAddr("stranger");
        vm.prank(stranger);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.passOn(4, "x");
        vm.prank(stranger);
        vm.expectRevert(FireMint.NotHolder.selector);
        fire.abandonCitizenship(5, "jimmy:signed-post/1");
        vm.prank(stranger);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.freeze(6, "a stranger writes this");
        assertEq(fire.charges(), beforeCharges);
        assertFalse(fire.frozen(4));
        assertFalse(fire.frozen(5));
        assertFalse(fire.frozen(6));
    }

    function test_aSecondPassOrRelightNeedsFreshVotes() public {
        string memory confirmation = "roll-keeper:2026-11-18";
        _passYes(4, confirmation);
        fire.passOn(4, confirmation);
        vm.prank(seats[1]);
        fire.petitionRelight(4);
        _relightYeses(4);
        vm.prank(seats[1]);
        fire.considerRelight(4);
        assertFalse(fire.frozen(4));
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.passOn(4, confirmation);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.passOn(4, "x");
        _freeze(4);
        vm.prank(seats[1]);
        fire.petitionRelight(4);
        vm.prank(seats[1]);
        vm.expectRevert(FireMint.NeedFourYeses.selector);
        fire.considerRelight(4);
        assertTrue(fire.frozen(4));
    }

    function test_passOnWithXFindsAnEmptyBallot() public {
        string memory confirmation = "roll-keeper:2026-11-18";
        _passYes(7, confirmation);
        uint256 beforeCharges = fire.charges();
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.passOn(7, "x");
        assertFalse(fire.frozen(7));
        assertEq(fire.charges(), beforeCharges);
        fire.passOn(7, confirmation);
        assertTrue(fire.frozen(7));
        assertEq(fire.freezeEvidence(7), confirmation);
    }

    function test_passOnBAfterReleaseWithANeedsFreshVotes() public {
        string memory confirmA = "confirmation-a";
        string memory confirmB = "confirmation-b";
        _passYes(4, confirmA);
        _passYes(4, confirmB);
        fire.passOn(4, confirmA);
        vm.prank(seats[1]);
        fire.petitionRelight(4);
        _relightYeses(4);
        vm.prank(seats[1]);
        fire.considerRelight(4);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.passOn(4, confirmB);
        assertFalse(fire.frozen(4));
    }

    function test_freezePathLeavesStaleBallotsUncountedAfterRelight() public {
        string memory stray = "stray-confirmation";
        _passYes(4, stray);
        _freeze(4);
        assertEq(fire.freezeEvidence(4), "The judge seat submits the record.");
        vm.prank(seats[1]);
        fire.petitionRelight(4);
        _relightYeses(4);
        vm.prank(seats[1]);
        fire.considerRelight(4);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.passOn(4, stray);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.freeze(4, "The judge seat submits the record.");
        assertFalse(fire.frozen(4));
    }

    function test_yesBindsTheLiveRound() public {
        string memory other = "other-confirmation";
        vm.prank(judge);
        fire.yes(4, "pass", other, POSTED);
        bytes32 stale = fire.passBallot(4, other);
        assertEq(fire.mark(stale, judge), 1);
        _freeze(4);
        vm.prank(seats[1]);
        fire.petitionRelight(4);
        _relightYeses(4);
        vm.prank(seats[1]);
        fire.considerRelight(4);
        assertEq(fire.mark(fire.passBallot(4, other), judge), 0);
        vm.prank(judge);
        fire.yes(4, "pass", other, POSTED);
        assertEq(fire.mark(fire.passBallot(4, other), judge), 1);
        assertEq(fire.mark(stale, judge), 1);
        vm.expectRevert(FireMint.NeedFreezeYeses.selector);
        fire.passOn(4, other);
    }

    function test_aStrangerConfirmationCastBeforeRelightHasNoYeses() public {
        _freeze(4);
        string memory other = "other-confirmation";
        _passYes(4, other);
        vm.prank(seats[1]);
        fire.petitionRelight(4);
        _relightYeses(4);
        vm.prank(seats[1]);
        fire.considerRelight(4);
        bytes32 key = fire.passBallot(4, other);
        assertEq(fire.mark(key, judge), 0);
        assertEq(fire.mark(key, seats[1]), 0);
        assertEq(fire.mark(key, keeper), 0);
    }

    function test_aStrangerCannotPetitionOrConsiderRelight() public {
        _freeze(4);
        uint256 beforeCharges = fire.charges();
        vm.prank(makeAddr("stranger"));
        vm.expectRevert(FireMint.NotSigner.selector);
        fire.petitionRelight(4);
        assertFalse(fire.relightQueued(4));
        vm.prank(makeAddr("stranger"));
        vm.expectRevert(FireMint.NotSigner.selector);
        fire.considerRelight(4);
        assertTrue(fire.frozen(4));
        assertEq(fire.charges(), beforeCharges);
    }

    function test_passingOnAndAbandoningReturnACharge() public {
        assertEq(fire.activeLights() + fire.charges(), 142);
        _passYes(4, "roll-keeper:2026-11-18");
        fire.passOn(4, "roll-keeper:2026-11-18");
        assertTrue(fire.frozen(4));
        assertEq(fire.freezeEvidence(4), "roll-keeper:2026-11-18");
        vm.prank(fire.holderOf(5));
        fire.abandonCitizenship(5, "jimmy:signed-post/1");
        assertTrue(fire.frozen(5));
        assertEq(fire.freezeEvidence(5), "jimmy:signed-post/1");
        assertEq(fire.activeLights() + fire.charges(), 142);
    }

    function test_relightClearsTheFreezeBallot() public {
        _freeze(1);
        vm.prank(seats[1]);
        fire.petitionRelight(1);
        vm.prank(seats[1]);
        vm.expectRevert(FireMint.NeedFourYeses.selector);
        fire.considerRelight(1);
        _relightYeses(1);
        vm.prank(seats[1]);
        fire.considerRelight(1);
        assertFalse(fire.frozen(1));
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.freeze(1, "The judge seat submits the record.");
        assertEq(fire.activeLights() + fire.charges(), 142);
    }

    function test_aPostedYesOnTheLiveRoundCounts() public {
        bytes32 ballot = fire.freezeBallot(1);
        vm.expectEmit(true, true, false, true);
        emit FireMint.YesPosted(ballot, judge, POSTED);
        vm.prank(judge);
        fire.yes(1, "freeze", "", POSTED);
        assertEq(fire.mark(ballot, judge), 1);
        assertEq(fire.hearthPosts(), 1);
    }

    function test_aYesWithNoPostDoesNotCount() public {
        vm.prank(judge);
        vm.expectRevert(FireMint.NotPosted.selector);
        fire.yes(1, "freeze", "", 0);
        assertEq(fire.mark(fire.freezeBallot(1), judge), 0);
        assertEq(fire.hearthPosts(), 0);
    }

    function test_aVoteBeforeTheRoundOpensDoesNotCount() public {
        vm.prank(judge);
        vm.expectRevert(FireMint.RoundNotOpen.selector);
        fire.yes(9, "freeze", "", POSTED);
        assertEq(fire.hearthPosts(), 0);
        assertFalse(fire.frozen(1));
    }

    function test_anEarlierBallotIsDeadAfterRelease() public {
        _freeze(4);
        assertEq(fire.mark(fire.freezeBallot(4), judge), 0);
        vm.expectRevert(FireMint.JudgeSeatRequired.selector);
        fire.freeze(4, "The judge seat submits the record.");
        assertTrue(fire.frozen(4));
    }

    function test_leafSupplyStaysZeroAndThreeOfFiveIsGone() public {
        address[6] memory councilSeats = seats;
        LeafMintFactory factory = new LeafMintFactory();
        (LeafToken token,,,) = factory.deploy(councilSeats, keeper, founderB, makeAddr("guardian"), keccak256("idle-fire"));
        assertEq(token.totalSupply(), 0);
        assertEq(token.PINNED_SUPPLY(), 0);
        assertTrue(token.pinEngaged());
        assertTrue(token.mintPaused());
        assertFalse(factory.KEEPER_PLANS_TO_MINT());
    }

    function _yesSeats(FireMint mint, uint256 count) internal {
        for (uint256 i; i < count; ++i) {
            vm.prank(seats[i]);
            mint.yesGrant(POSTED);
        }
    }

    function _allSeven(FireMint mint) internal {
        _yesSeats(mint, 6);
        vm.prank(keeper);
        mint.yesGrant(POSTED);
    }

    function _passYes(uint256 id, string memory confirmation) internal {
        vm.prank(judge);
        fire.yes(id, "pass", confirmation, POSTED);
        vm.prank(seats[1]);
        fire.yes(id, "pass", confirmation, POSTED);
        vm.prank(seats[2]);
        fire.yes(id, "pass", confirmation, POSTED);
        vm.prank(keeper);
        fire.yes(id, "pass", confirmation, POSTED);
    }

    function _relightYeses(uint256 id) internal {
        vm.prank(seats[0]);
        fire.yes(id, "relight", "", POSTED);
        vm.prank(seats[1]);
        fire.yes(id, "relight", "", POSTED);
        vm.prank(seats[2]);
        fire.yes(id, "relight", "", POSTED);
        vm.prank(keeper);
        fire.yes(id, "relight", "", POSTED);
    }

    function _freeze(uint256 id) internal {
        vm.prank(judge);
        fire.yes(id, "freeze", "", POSTED);
        vm.prank(seats[1]);
        fire.yes(id, "freeze", "", POSTED);
        vm.prank(seats[2]);
        fire.yes(id, "freeze", "", POSTED);
        vm.prank(keeper);
        fire.yes(id, "freeze", "", POSTED);
        fire.freeze(id, "The judge seat submits the record.");
    }

    function _sort(address[6] memory items) internal pure {
        for (uint256 i; i < 6; ++i) {
            for (uint256 j = i + 1; j < 6; ++j) {
                if (items[j] < items[i]) (items[i], items[j]) = (items[j], items[i]);
            }
        }
    }
}
