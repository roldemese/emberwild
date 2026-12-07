// SPDX-License-Identifier: MIT
// SIMULATION / NOT DEPLOYED
pragma solidity 0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ILeafTimelock} from "./ILeaf.sol";
import {LeafLocal} from "./LeafLocal.sol";

/// @title Leaf council
/// @notice PROPOSED. Six Hearth Council seats plus the Keeper. The Keeper's yes
///         is the seal. Scheduling or cancelling needs all seven yeses.
///         An abstention is not a yes. An empty seat freezes the mint.
///         The old 5-signer threshold of 3 is refused.
contract LeafCouncil is ReentrancyGuard {
    uint256 public constant SEAT_COUNT = 6;
    uint256 public constant YES_REQUIRED = 7;
    uint8 internal constant YES = 1;
    uint8 internal constant ABSTAIN = 2;

    address public immutable factory;
    address public immutable keeper;
    address public immutable secondFounder;
    address public timelock;

    address[6] private _seats;

    mapping(bytes32 id => uint256 count) public approvals;
    mapping(bytes32 id => mapping(address voter => uint8 mark)) public mark;
    mapping(bytes32 id => bool done) public queued;
    mapping(bytes32 id => bool yes) public keeperYes;

    mapping(bytes32 id => uint256 count) public cancelApprovals;
    mapping(bytes32 id => mapping(address voter => uint8 mark)) public cancelMark;
    mapping(bytes32 id => bool yes) public cancelKeeperYes;

    mapping(bytes32 offer => address founder) private _fillOffer;
    mapping(uint256 index => uint256 count) public adviceCount;

    struct Advice {
        address seat;
        bool assent;
        string note;
    }

    error BindRefused();
    error BadThreshold();
    error SignersUnsorted();
    error Unbound();
    error NotSigner();
    error AlreadyVoted();
    error NotVoted();
    error AlreadyQueued();
    error NoValue();
    error NotFounder();
    error FoundersRequired();
    error AdviceRequired();
    error SeatOccupied();
    error ZeroAddress();

    event TimelockBound(address indexed timelock);
    event Approved(bytes32 indexed id, address indexed signer, uint256 count);
    event Sealed(bytes32 indexed id, address indexed keeper);
    event Abstained(bytes32 indexed id, address indexed voter);
    event Revoked(bytes32 indexed id, address indexed signer, uint256 count);
    event Queued(bytes32 indexed id, bytes32 indexed timelockId);
    event CancelApproved(bytes32 indexed id, address indexed signer, uint256 count);
    event CancelRevoked(bytes32 indexed id, address indexed signer, uint256 count);
    event CouncilCancelled(bytes32 indexed id);
    event AdviceRecorded(uint256 indexed index, address indexed seat, bool assent, string note);
    event SeatFilled(uint256 indexed index, address indexed seat);

    constructor(address[6] memory seats_, address keeper_, address founderB_, address factory_) {
        LeafLocal.localOnly();
        if (keeper_ == address(0) || founderB_ == address(0) || factory_ == address(0)) revert BadThreshold();
        if (keeper_ == founderB_) revert BadThreshold();
        factory = factory_;
        keeper = keeper_;
        secondFounder = founderB_;
        address previous = address(0);
        for (uint256 i; i < SEAT_COUNT; ++i) {
            address seat = seats_[i];
            _seats[i] = seat;
            if (seat == address(0)) continue;
            if (seat <= previous || seat == keeper_ || seat == founderB_) revert SignersUnsorted();
            previous = seat;
        }
    }

    function threshold() external pure returns (uint256) {
        return YES_REQUIRED;
    }

    function signerCount() external pure returns (uint256) {
        return SEAT_COUNT;
    }

    function signerAt(uint256 index) external view returns (address) {
        return _seats[index];
    }

    function isSigner(address account) public view returns (bool) {
        if (account == address(0)) return false;
        for (uint256 i; i < SEAT_COUNT; ++i) {
            if (_seats[i] == account) return true;
        }
        return false;
    }

    function mintFrozen() public view returns (bool) {
        for (uint256 i; i < SEAT_COUNT; ++i) {
            if (_seats[i] == address(0)) return true;
        }
        return false;
    }

    function bindTimelock(address timelock_) external {
        LeafLocal.localOnly();
        if (msg.sender != factory || timelock != address(0)) revert BindRefused();
        if (timelock_.code.length == 0) revert BindRefused();
        timelock = timelock_;
        emit TimelockBound(timelock_);
    }

    /// @notice A seat yes, or the Keeper's seal. The call schedules only at seven yeses.
    function approve(
        address target,
        uint256 value,
        bytes calldata data,
        bytes32 predecessor,
        bytes32 salt,
        uint256 delay
    ) external nonReentrant {
        LeafLocal.localOnly();
        if (value != 0) revert NoValue();
        if (timelock == address(0)) revert Unbound();
        bytes32 id = _id(target, value, data, predecessor, salt, delay);
        if (queued[id]) revert AlreadyQueued();
        if (msg.sender == keeper) {
            if (keeperYes[id]) revert AlreadyVoted();
            keeperYes[id] = true;
            mark[id][msg.sender] = YES;
            emit Sealed(id, msg.sender);
        } else {
            if (!isSigner(msg.sender)) revert NotSigner();
            if (mark[id][msg.sender] == YES) revert AlreadyVoted();
            mark[id][msg.sender] = YES;
            approvals[id] += 1;
            emit Approved(id, msg.sender, approvals[id]);
        }
        _queueIfReady(id, target, value, data, predecessor, salt, delay);
    }

    /// @notice An abstention is recorded and is not a yes.
    function abstain(
        address target,
        uint256 value,
        bytes calldata data,
        bytes32 predecessor,
        bytes32 salt,
        uint256 delay
    ) external nonReentrant {
        LeafLocal.localOnly();
        if (value != 0) revert NoValue();
        bytes32 id = _id(target, value, data, predecessor, salt, delay);
        if (queued[id]) revert AlreadyQueued();
        if (msg.sender == keeper) {
            if (mark[id][msg.sender] == ABSTAIN) revert AlreadyVoted();
            keeperYes[id] = false;
            mark[id][msg.sender] = ABSTAIN;
        } else {
            if (!isSigner(msg.sender)) revert NotSigner();
            if (mark[id][msg.sender] != 0) revert AlreadyVoted();
            mark[id][msg.sender] = ABSTAIN;
        }
        emit Abstained(id, msg.sender);
    }

    /// @notice Take back a yes before the seven are reached.
    function revoke(
        address target,
        uint256 value,
        bytes calldata data,
        bytes32 predecessor,
        bytes32 salt,
        uint256 delay
    ) external nonReentrant {
        LeafLocal.localOnly();
        if (value != 0) revert NoValue();
        bytes32 id = _id(target, value, data, predecessor, salt, delay);
        if (queued[id]) revert AlreadyQueued();
        if (msg.sender == keeper) {
            if (!keeperYes[id]) revert NotVoted();
            keeperYes[id] = false;
            mark[id][msg.sender] = 0;
            emit Revoked(id, msg.sender, approvals[id]);
            return;
        }
        if (mark[id][msg.sender] != YES) revert NotVoted();
        mark[id][msg.sender] = 0;
        approvals[id] -= 1;
        emit Revoked(id, msg.sender, approvals[id]);
    }

    /// @notice Four of seven yeses cancel one timelock call, including while a seat is empty. Cancel cannot mint.
    function approveCancel(bytes32 id) external nonReentrant {
        LeafLocal.localOnly();
        if (timelock == address(0)) revert Unbound();
        if (cancelApprovals[id] > SEAT_COUNT) revert AlreadyQueued();
        if (msg.sender == keeper) {
            if (cancelKeeperYes[id]) revert AlreadyVoted();
            cancelKeeperYes[id] = true;
            cancelMark[id][msg.sender] = YES;
            emit CancelApproved(id, msg.sender, cancelApprovals[id]);
        } else {
            if (!isSigner(msg.sender)) revert NotSigner();
            if (cancelMark[id][msg.sender] == YES) revert AlreadyVoted();
            cancelMark[id][msg.sender] = YES;
            cancelApprovals[id] += 1;
            emit CancelApproved(id, msg.sender, cancelApprovals[id]);
        }
        uint256 yeses = cancelApprovals[id];
        if (cancelKeeperYes[id]) yeses += 1;
        if (cancelApprovals[id] <= SEAT_COUNT && yeses >= 4) {
            cancelApprovals[id] = SEAT_COUNT + 1;
            ILeafTimelock(timelock).cancel(id);
            emit CouncilCancelled(id);
        }
    }

    /// @notice Take back a cancel yes before the seven are reached.
    function revokeCancel(bytes32 id) external nonReentrant {
        LeafLocal.localOnly();
        if (cancelApprovals[id] > SEAT_COUNT) revert AlreadyQueued();
        if (msg.sender == keeper) {
            if (!cancelKeeperYes[id]) revert NotVoted();
            cancelKeeperYes[id] = false;
            cancelMark[id][msg.sender] = 0;
            emit CancelRevoked(id, msg.sender, cancelApprovals[id]);
            return;
        }
        if (cancelMark[id][msg.sender] != YES) revert NotVoted();
        cancelMark[id][msg.sender] = 0;
        cancelApprovals[id] -= 1;
        emit CancelRevoked(id, msg.sender, cancelApprovals[id]);
    }

    function offerFill(uint256 index, address next, Advice[] calldata advice) external nonReentrant {
        LeafLocal.localOnly();
        if (msg.sender != keeper && msg.sender != secondFounder) revert NotFounder();
        if (advice.length == 0) revert AdviceRequired();
        if (index >= SEAT_COUNT || _seats[index] != address(0)) revert SeatOccupied();
        if (next == address(0)) revert ZeroAddress();
        _fillOffer[keccak256(abi.encode(index, next, advice))] = msg.sender;
    }

    function fillSeat(uint256 index, address next, Advice[] calldata advice) external nonReentrant {
        LeafLocal.localOnly();
        if (msg.sender != keeper && msg.sender != secondFounder) revert NotFounder();
        if (advice.length == 0) revert AdviceRequired();
        if (index >= SEAT_COUNT || _seats[index] != address(0)) revert SeatOccupied();
        address offer = _fillOffer[keccak256(abi.encode(index, next, advice))];
        if (offer == address(0) || offer == msg.sender) revert FoundersRequired();
        if (next == address(0) || next == keeper || next == secondFounder || isSigner(next)) revert ZeroAddress();
        for (uint256 i; i < advice.length; ++i) {
            if (bytes(advice[i].note).length == 0 || !isSigner(advice[i].seat)) revert AdviceRequired();
            adviceCount[index] += 1;
            emit AdviceRecorded(index, advice[i].seat, advice[i].assent, advice[i].note);
        }
        _seats[index] = next;
        emit SeatFilled(index, next);
    }

    function _queueIfReady(
        bytes32 id,
        address target,
        uint256 value,
        bytes calldata data,
        bytes32 predecessor,
        bytes32 salt,
        uint256 delay
    ) internal {
        if (mintFrozen() || approvals[id] != SEAT_COUNT || !keeperYes[id] || queued[id]) return;
        queued[id] = true;
        bytes32 timelockId = ILeafTimelock(timelock).schedule(target, value, data, predecessor, salt, delay);
        emit Queued(id, timelockId);
    }

    function _id(
        address target,
        uint256 value,
        bytes calldata data,
        bytes32 predecessor,
        bytes32 salt,
        uint256 delay
    ) internal pure returns (bytes32) {
        return keccak256(abi.encode(target, value, keccak256(data), predecessor, salt, delay));
    }

    receive() external payable {
        revert NoValue();
    }
}
