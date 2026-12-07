// SPDX-License-Identifier: MIT
// SIMULATION / NOT DEPLOYED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {AuditConstants} from "../src/AuditConstants.sol";
import {FireMint} from "emberwild/FireMint.sol";

/// @notice Local actors only. Labels are roles, not people.
abstract contract AuditFixture is Test {
    uint256 internal constant MIN_ACTIVE_SEATS = AuditConstants.MIN_ACTIVE_SEATS;
    uint256 internal constant QUORUM_FLOOR = AuditConstants.QUORUM_FLOOR;
    uint256 internal constant GRANT_YESES = AuditConstants.GRANT_YESES;
    uint8 internal constant MARK_YES = 1;
    /// @notice A dated hearth post. The mint refuses a yes with no post.
    uint256 internal constant POSTED = 1_763_932_260;

    FireMint internal full;
    FireMint internal vacant;
    address internal keeper;
    address internal founderB;
    address internal judge;
    address internal stranger;
    address[6] internal seats;

    function setUp() public virtual {
        keeper = makeAddr("keeper");
        founderB = makeAddr("founder-b");
        stranger = makeAddr("stranger");
        address[6] memory ordered;
        for (uint256 i; i < 6; ++i) {
            ordered[i] = makeAddr(string.concat("seat-", vm.toString(i + 1)));
        }
        _sort(ordered);
        for (uint256 i; i < 6; ++i) seats[i] = ordered[i];
        judge = ordered[0];
        full = new FireMint(ordered, keeper, founderB, judge);
        address[6] memory open = ordered;
        open[5] = address(0);
        vacant = new FireMint(open, keeper, founderB, judge);
    }

    function _freshFull() internal returns (FireMint mint) {
        mint = new FireMint(seats, keeper, founderB, judge);
    }

    function _freshVacant() internal returns (FireMint mint) {
        address[6] memory open = seats;
        open[5] = address(0);
        mint = new FireMint(open, keeper, founderB, judge);
    }

    function _activeSeats(FireMint mint) internal view returns (uint256 n) {
        for (uint256 i; i < 6; ++i) {
            if (mint.seatAt(i) != address(0)) n += 1;
        }
    }

    function _yeses(FireMint mint, bytes32 proposal) internal view returns (uint256 n) {
        for (uint256 i; i < 6; ++i) {
            address seat = mint.seatAt(i);
            if (seat != address(0) && mint.mark(proposal, seat) == MARK_YES) n += 1;
        }
        if (mint.mark(proposal, mint.keeper()) == MARK_YES) n += 1;
    }

    function _tie(FireMint mint) internal view {
        assertEq(mint.activeLights() + mint.charges(), AuditConstants.HARD_CAP);
        assertLe(mint.activeLights(), AuditConstants.HARD_CAP);
        assertEq(mint.remaining(), AuditConstants.HARD_CAP - mint.activeLights());
        assertEq(mint.totalLights(), mint.activeLights());
        assertEq(_activeSeats(mint) < MIN_ACTIVE_SEATS, mint.mintFrozen());
        assertFalse(mint.estateHoldsFire(0));
        assertFalse(mint.estateCanVote(0));
        assertTrue(mint.issued(0));
        assertEq(mint.labelOf(0), "");
    }

    function _yesGrantSeat(FireMint mint, uint256 index) internal {
        address seat = mint.seatAt(index);
        if (seat == address(0)) return;
        vm.prank(seat);
        mint.yesGrant(POSTED);
    }

    function _yesGrantKeeper(FireMint mint) internal {
        vm.prank(mint.keeper());
        mint.yesGrant(POSTED);
    }

    /// @notice Seven yeses on the live grant ballot. The mint names that ballot.
    function _allSeven(FireMint mint) internal {
        for (uint256 i; i < 6; ++i) _yesGrantSeat(mint, i);
        _yesGrantKeeper(mint);
    }

    function _yesCancelSeat(FireMint mint, bytes32 subject, uint256 index) internal {
        address seat = mint.seatAt(index);
        if (seat == address(0)) return;
        vm.prank(seat);
        mint.yesCancel(subject, POSTED);
    }

    function _yesCancelKeeper(FireMint mint, bytes32 subject) internal {
        vm.prank(mint.keeper());
        mint.yesCancel(subject, POSTED);
    }

    function _yesLive(FireMint mint, address who, uint256 id, string memory kind, string memory confirmation) internal {
        vm.prank(who);
        mint.yes(id, kind, confirmation, POSTED);
    }

    function _freezeYeses(FireMint mint, uint256 id) internal {
        _yesLive(mint, mint.judgeSeat(), id, "freeze", "");
        _yesLive(mint, mint.seatAt(1), id, "freeze", "");
        _yesLive(mint, mint.seatAt(2), id, "freeze", "");
        _yesLive(mint, mint.keeper(), id, "freeze", "");
    }

    function _sort(address[6] memory items) internal pure {
        for (uint256 i; i < 6; ++i) {
            for (uint256 j = i + 1; j < 6; ++j) {
                if (items[j] < items[i]) (items[i], items[j]) = (items[j], items[i]);
            }
        }
    }
}
