// SPDX-License-Identifier: MIT
// SIMULATION / NOT DEPLOYED
pragma solidity 0.8.28;

import {CommonBase} from "forge-std/Base.sol";
import {Test} from "forge-std/Test.sol";
import {AuditConstants} from "../src/AuditConstants.sol";
import {LeafCouncil} from "emberwild/LeafCouncil.sol";
import {LeafMintFactory} from "emberwild/LeafMintFactory.sol";
import {LeafMintGate} from "emberwild/LeafMintGate.sol";
import {LeafTimelock} from "emberwild/LeafTimelock.sol";
import {LeafToken} from "emberwild/LeafToken.sol";

/// @notice Unprivileged calls keep the reference Leaf pinned at 0.
contract LeafPinInvariantTest is Test {
    LeafToken internal token;
    LeafMintGate internal gate;
    LeafTimelock internal timelock;
    LeafCouncil internal council;
    IdleLeafHandler internal handler;
    address internal keeper;
    address internal founderB;
    address internal guardian;
    address[6] internal seats;

    function setUp() public {
        keeper = makeAddr("keeper");
        founderB = makeAddr("founder-b");
        guardian = makeAddr("guardian");
        address[6] memory ordered;
        for (uint256 i; i < 6; ++i) {
            ordered[i] = makeAddr(string.concat("seat-", vm.toString(i + 1)));
        }
        for (uint256 i; i < 6; ++i) {
            for (uint256 j = i + 1; j < 6; ++j) {
                if (ordered[j] < ordered[i]) (ordered[i], ordered[j]) = (ordered[j], ordered[i]);
            }
        }
        for (uint256 i; i < 6; ++i) seats[i] = ordered[i];
        LeafMintFactory factory = new LeafMintFactory();
        (token, gate, timelock, council) =
            factory.deploy(ordered, keeper, founderB, guardian, keccak256("audit-pin"));
        handler = new IdleLeafHandler(token, gate, council, timelock);
        targetContract(address(handler));
        bytes4[] memory selectors = new bytes4[](1);
        selectors[0] = IdleLeafHandler.poke.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
    }

    function invariant_leafStaysPinnedAtZero() public view {
        assertFalse(handler.leaked());
        assertEq(token.totalSupply(), AuditConstants.PINNED_LEAF);
        assertEq(token.PINNED_SUPPLY(), AuditConstants.PINNED_LEAF);
        assertTrue(token.pinEngaged());
        assertTrue(token.mintPaused());
        assertEq(gate.pinNonce(), 0);
        assertEq(gate.mintNonce(), 0);
        assertEq(council.threshold(), 7);
        assertEq(council.signerCount(), 6);
        assertEq(token.balanceOf(address(handler)), 0);
        assertEq(token.balanceOf(keeper), 0);
        assertEq(timelock.allowedTarget(), address(gate));
    }
}

contract IdleLeafHandler is CommonBase {
    LeafToken internal token;
    LeafMintGate internal gate;
    LeafCouncil internal council;
    LeafTimelock internal timelock;
    bool public leaked;

    constructor(LeafToken token_, LeafMintGate gate_, LeafCouncil council_, LeafTimelock timelock_) {
        token = token_;
        gate = gate_;
        council = council_;
        timelock = timelock_;
    }

    function poke(address caller, uint256 amount, bytes32 salt) external {
        if (
            caller == address(token) || caller == address(gate) || caller == address(timelock)
                || caller == address(council) || caller == address(0)
        ) {
            caller = address(0xBEEF);
        }
        uint256 deadline = block.timestamp + 1 days;
        vm.prank(caller);
        try gate.mint(caller, amount, hex"01", hex"02", deadline) {} catch {}
        vm.prank(caller);
        try gate.liftPin(hex"01", hex"02", deadline) {} catch {}
        vm.prank(caller);
        try gate.pause() {} catch {}
        vm.prank(caller);
        try gate.unpause() {} catch {}
        vm.prank(caller);
        try token.mint(caller, amount) {} catch {}
        vm.prank(caller);
        try token.liftPin() {} catch {}
        vm.prank(caller);
        try token.unpauseMint() {} catch {}
        vm.prank(caller);
        try token.transfer(caller, 0) {} catch {}
        vm.prank(caller);
        try council.approve(address(gate), 0, hex"01", bytes32(0), salt, 7 days) {} catch {}
        vm.prank(caller);
        try council.approveCancel(salt) {} catch {}
        vm.prank(caller);
        try timelock.execute(address(gate), 0, hex"01", bytes32(0), salt) {} catch {}
        vm.prank(caller);
        try timelock.schedule(address(token), 0, hex"01", bytes32(0), salt, 7 days) {} catch {}
        if (
            token.totalSupply() != 0 || !token.pinEngaged() || !token.mintPaused() || token.PINNED_SUPPLY() != 0
                || token.balanceOf(caller) != 0 || gate.pinNonce() != 0 || gate.mintNonce() != 0
        ) {
            leaked = true;
        }
    }
}

/// @notice Fuzz and scripted checks around the pin, the 4-of-7 cancel, and a vacant bench.
contract LeafPinFuzzTest is Test {
    address internal keeper;
    address internal founderB;
    address internal guardian;
    address[6] internal seats;

    function _actors() internal {
        keeper = makeAddr("keeper");
        founderB = makeAddr("founder-b");
        guardian = makeAddr("guardian");
        for (uint256 i; i < 6; ++i) seats[i] = makeAddr(string.concat("seat-", vm.toString(i + 1)));
        for (uint256 i; i < 6; ++i) {
            for (uint256 j = i + 1; j < 6; ++j) {
                if (seats[j] < seats[i]) (seats[i], seats[j]) = (seats[j], seats[i]);
            }
        }
    }

    function _boot(bytes32 salt)
        internal
        returns (LeafToken token, LeafMintGate gate, LeafTimelock timelock, LeafCouncil council)
    {
        _actors();
        return (new LeafMintFactory()).deploy(seats, keeper, founderB, guardian, salt);
    }

    function testFuzz_randomMintAndLiftLeaveSupplyAtZero(address caller, uint256 amount, bytes calldata sig, uint256 deadline)
        public
    {
        (LeafToken token, LeafMintGate gate,,) = _boot(bytes32(uint256(uint160(caller)) ^ deadline));
        vm.prank(caller);
        vm.expectRevert();
        gate.mint(caller, amount, sig, sig, deadline);
        vm.prank(caller);
        vm.expectRevert();
        gate.liftPin(sig, sig, deadline);
        assertEq(token.totalSupply(), 0);
        assertTrue(token.pinEngaged());
        assertTrue(token.mintPaused());
        assertEq(gate.mintNonce(), 0);
        assertEq(gate.pinNonce(), 0);
    }

    function test_cancelFloorStopsAScheduledCallAndDoesNotMint() public {
        (LeafToken token, LeafMintGate gate, LeafTimelock timelock, LeafCouncil council) = _boot(keccak256("cancel-floor"));
        address[6] memory ordered = seats;
        bytes memory data = abi.encodeCall(LeafMintGate.pause, ());
        bytes32 salt = keccak256("pause");
        uint256 delay = timelock.delay();
        for (uint256 i; i < 6; ++i) {
            vm.prank(ordered[i]);
            council.approve(address(gate), 0, data, bytes32(0), salt, delay);
        }
        vm.prank(keeper);
        council.approve(address(gate), 0, data, bytes32(0), salt, delay);
        bytes32 id = timelock.hashOperation(address(gate), 0, data, bytes32(0), salt);
        assertGt(timelock.readyAt(id), block.timestamp);

        for (uint256 i; i < 3; ++i) {
            vm.prank(ordered[i]);
            council.approveCancel(id);
        }
        assertGt(timelock.readyAt(id), 0);
        vm.prank(keeper);
        council.approveCancel(id);
        assertEq(timelock.readyAt(id), 0);
        vm.expectRevert();
        timelock.execute(address(gate), 0, data, bytes32(0), salt);
        assertEq(token.totalSupply(), 0);
        assertTrue(token.pinEngaged());
        assertTrue(token.mintPaused());
    }

    function test_vacantBenchCannotQueueAndSupplyStaysZero() public {
        _actors();
        seats[5] = address(0);
        (LeafToken token,, LeafTimelock timelock, LeafCouncil council) =
            (new LeafMintFactory()).deploy(seats, keeper, founderB, guardian, keccak256("vacant-bench"));
        assertTrue(council.mintFrozen());
        assertEq(_filled(council), 5);
        bytes memory data = abi.encodeCall(LeafMintGate.pause, ());
        bytes32 salt = keccak256("no-queue");
        for (uint256 i; i < 5; ++i) {
            vm.prank(seats[i]);
            council.approve(address(token), 0, data, bytes32(0), salt, 7 days);
        }
        vm.prank(keeper);
        council.approve(address(token), 0, data, bytes32(0), salt, 7 days);
        bytes32 id = keccak256(abi.encode(address(token), uint256(0), keccak256(data), bytes32(0), salt, uint256(7 days)));
        assertFalse(council.queued(id));
        assertEq(timelock.readyAt(id), 0);
        assertEq(token.totalSupply(), 0);
        assertTrue(token.pinEngaged());
    }

    function testFuzz_strangerCannotMintTheToken(address caller, address to, uint256 amount) public {
        (LeafToken token,,,) = _boot(bytes32(uint256(uint160(caller))));
        vm.assume(caller != token.mintGate());
        vm.prank(caller);
        vm.expectRevert();
        token.mint(to, amount);
        vm.prank(caller);
        vm.expectRevert();
        token.liftPin();
        assertEq(token.totalSupply(), 0);
        assertTrue(token.pinEngaged());
    }

    function _filled(LeafCouncil council) internal view returns (uint256 n) {
        for (uint256 i; i < 6; ++i) {
            if (council.signerAt(i) != address(0)) n += 1;
        }
    }
}
