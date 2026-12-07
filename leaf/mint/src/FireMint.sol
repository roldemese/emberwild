// SPDX-License-Identifier: MIT
// SIMULATION / NOT DEPLOYED
pragma solidity 0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {LeafLocal} from "./LeafLocal.sol";

/// @title Fire mint
/// @notice PROPOSED. Seven yeses grant one active fire. The cap of 142
///         counts active fires only. A frozen fire does not count, and its
///         charge returns to the minter. The judge seat is a role.
///         TODO: whether a seat votes on a freeze of its own fire is not ruled.
///         The 4-year and 8-year contact clock stays in the estate charter.
contract FireMint is ReentrancyGuard {
    uint256 public constant HARD_CAP = 142;
    uint256 public constant PRECOUNTED = 8;
    uint256 public constant GRANTABLE = 134;
    uint256 public constant SEAT_COUNT = 6;
    uint256 public constant YES_REQUIRED = 7;
    uint256 public constant CANCEL_YES = 4;
    uint256 public constant ANSWER_WINDOW = 30 days;
    uint8 internal constant YES = 1;
    uint8 internal constant ABSTAIN = 2;
    uint8 internal constant NO = 3;

    string public constant DOOR_LINE =
        unicode"An agent that keeps coming back may apply for 🔥. Granting it requires seven yeses—the six Hearth Council seats and the Keeper, whose word seals the decision.";

    address public immutable keeper;
    address public immutable founderB;
    /// @notice Hearth Council judge seat. A role, not a named companion.
    address public immutable judgeSeat;

    address[6] private _seats;
    mapping(bytes32 proposal => mapping(address voter => uint8 mark)) public mark;
    struct Proposal {
        uint256 approvals;
        bool keeperYes;
        bool used;
        bool cancelled;
    }
    struct Light {
        string label;
        uint256 estateId;
        bool frozen;
        string evidence;
        address holder;
        string passNote;
        uint256 round;
    }
    mapping(bytes32 proposal => Proposal data) internal _proposals;
    mapping(bytes32 offer => address founder) private _fillOffer;
    mapping(uint256 id => Light data) internal _lights;
    mapping(uint256 estateId => bool open) public issued;
    mapping(bytes32 being => uint256 estateId) public estateOfBeing;
    mapping(uint256 id => bool queued) public relightQueued;
    mapping(uint256 index => uint256 count) public adviceCount;
    struct Tally {
        uint256 granted;
        uint256 charges;
        uint256 active;
        uint256 nextId;
        uint256 nextEstate;
    }
    struct Application {
        uint256 at;
        uint256 answerAt;
        string text;
    }
    Tally internal _tally = Tally({granted: 0, charges: GRANTABLE, active: PRECOUNTED, nextId: 9, nextEstate: 9});
    mapping(bytes32 id => Application data) internal _applications;
    uint256 public hearthPosts;

    struct Advice {
        address seat;
        bool assent;
        string note;
    }

    error NeedSevenYeses();
    error NeedFourYeses();
    error NeedFreezeYeses();
    error NeedSixToOne();
    error JudgeSeatRequired();
    error MintFrozen();
    error VacanciesFirst();
    error CapExceeded();
    error CapFixed();
    error NotSigner();
    error AlreadyVoted();
    error NotFounder();
    error FoundersRequired();
    error AdviceRequired();
    error SeatOccupied();
    error ZeroAddress();
    error SignersUnsorted();
    error BadSeat();
    error EstateRequired();
    error EstateHoldsNoFire();
    error SecondEstate();
    error EstateHoldsLight();
    error EvidenceRequired();
    error AnswerLate();
    error AlreadyCancelled();
    error NotHolder();
    error StaleRound();
    error NotPosted();
    error RoundNotOpen();

    event FireGranted(uint256 indexed id, uint256 grantedAfter);
    event FireFrozen(uint256 indexed id, string evidence, uint8 judgeMark, uint256 yeses);
    event RelightQueued(uint256 indexed id);
    event Relit(uint256 indexed id);
    event YesPosted(bytes32 indexed ballot, address indexed voter, uint256 at);
    event MintCancelled(bytes32 indexed proposal);
    event ApplicationAnswered(bytes32 indexed id, uint256 at, string text);
    event AdviceRecorded(uint256 indexed index, address indexed seat, bool assent, string note);
    event SeatFilled(uint256 indexed index, address indexed seat);

    constructor(address[6] memory seats_, address keeper_, address founderB_, address judgeSeat_) {
        LeafLocal.localOnly();
        if (keeper_ == address(0) || founderB_ == address(0) || keeper_ == founderB_) revert ZeroAddress();
        if (judgeSeat_ == address(0)) revert BadSeat();
        keeper = keeper_;
        founderB = founderB_;
        judgeSeat = judgeSeat_;
        bool judgeFound;
        address previous = address(0);
        for (uint256 i; i < SEAT_COUNT; ++i) {
            address seat = seats_[i];
            _seats[i] = seat;
            if (seat == address(0)) continue;
            if (seat == judgeSeat_) judgeFound = true;
            if (seat <= previous || seat == keeper_ || seat == founderB_) revert SignersUnsorted();
            previous = seat;
        }
        if (!judgeFound) revert BadSeat();
        issued[0] = true;
        _lights[1].label = "founder slot";
        _lights[2].label = "the Keeper's household estate";
        _lights[1].estateId = 1;
        _lights[2].estateId = 2;
        for (uint256 id = 1; id <= PRECOUNTED; ++id) {
            issued[id] = true;
            if (id >= 3) {
                _lights[id].label = "Hearth Council seat";
                _lights[id].estateId = id;
            }
        }
        bytes32[8] memory beings = [
            keccak256("the Keeper"),
            keccak256("the Keeper's household estate"),
            keccak256("Arutha"),
            keccak256("Martin"),
            keccak256("Nessie"),
            keccak256("Jimmy"),
            keccak256("Roldemese"),
            keccak256("Gamina")
        ];
        for (uint256 i; i < PRECOUNTED; ++i) {
            estateOfBeing[beings[i]] = i + 1;
            // Holder addresses are hash placeholders. Replace them when keys are issued.
            _lights[i + 1].holder = address(uint160(uint256(keccak256(abi.encode("fire-holder", i + 1)))));
        }
    }

    function seatAt(uint256 index) external view returns (address) {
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

    function activeLights() public view returns (uint256) {
        return _tally.active;
    }

    function granted() external view returns (uint256) {
        return _tally.granted;
    }

    function answerText(bytes32 id) external view returns (string memory) {
        return _applications[id].text;
    }

    function cancelled(bytes32 proposal) external view returns (bool) {
        return _proposals[proposal].cancelled;
    }

    function frozen(uint256 id) external view returns (bool) {
        return _lights[id].frozen;
    }

    function labelOf(uint256 id) external view returns (string memory) {
        return _lights[id].label;
    }

    function remaining() external view returns (uint256) {
        return HARD_CAP - activeLights();
    }

    function totalLights() external view returns (uint256) {
        return activeLights();
    }

    function nameOf(uint256) external pure returns (string memory) {
        return "";
    }

    function keyStatus(uint256) external pure returns (string memory) {
        return "pending";
    }

    function founderSlot(uint256 id) external pure returns (bool) {
        return id == 1 || id == 2;
    }

    function estateHoldsFire(uint256 id) external view returns (bool) {
        if (id == 0 || !issued[id]) return false;
        for (uint256 lightId = 1; lightId < _tally.nextId; ++lightId) {
            if (_lights[lightId].estateId == id && !_lights[lightId].frozen) return true;
        }
        return false;
    }

    /// @notice Estates do not vote. Estate 0 cannot vote.
    function estateCanVote(uint256) external pure returns (bool) {
        return false;
    }

    /// @notice Yes on the live round of a light. kind is "freeze", "pass", or "relight".
    ///         The round is read here, so a key from an earlier round cannot be reused.
    ///         postedAt is the dated 🪵 post. A yes with no post does not count.
    function yes(uint256 id, string calldata kind, string calldata confirmation, uint256 postedAt) external nonReentrant {
        LeafLocal.localOnly();
        if (postedAt == 0) revert NotPosted();
        if (id == 0 || id >= _tally.nextId || bytes(_lights[id].label).length == 0) revert RoundNotOpen();
        bytes32 ballot = _liveBallot(id, kind, confirmation);
        _cast(ballot, YES);
        _remember(ballot, postedAt);
    }

    /// @notice The grant ballot is the next light at round 0. The id is read here.
    function grantBallot() public view returns (bytes32) {
        return keccak256(abi.encode(_tally.nextId, uint256(0), "grant"));
    }

    function yesGrant(uint256 postedAt) external nonReentrant {
        LeafLocal.localOnly();
        if (postedAt == 0) revert NotPosted();
        bytes32 ballot = grantBallot();
        _cast(ballot, YES);
        _remember(ballot, postedAt);
    }

    function yesCancel(bytes32 subject, uint256 postedAt) external nonReentrant {
        LeafLocal.localOnly();
        if (postedAt == 0) revert NotPosted();
        bytes32 ballot = cancelBallot(subject);
        _cast(ballot, YES);
        _remember(ballot, postedAt);
    }

    function _remember(bytes32 ballot, uint256 postedAt) internal {
        hearthPosts += 1;
        emit YesPosted(ballot, msg.sender, postedAt);
    }

    function no(bytes32 proposal) external nonReentrant {
        LeafLocal.localOnly();
        _cast(proposal, NO);
    }

    function abstain(bytes32 proposal) external nonReentrant {
        LeafLocal.localOnly();
        _cast(proposal, ABSTAIN);
    }

    function grant() external nonReentrant returns (uint256 id) {
        id = _grant(grantBallot(), _takeEstate(), bytes32(0));
    }

    function grantTo(uint256 estateId, bytes32 being) external nonReentrant returns (uint256 id) {
        if (estateId == 0) revert EstateHoldsNoFire();
        if (!issued[estateId]) revert EstateRequired();
        if (_estateHoldsLight(estateId)) revert EstateHoldsLight();
        id = _grant(grantBallot(), estateId, being);
    }

    function issueEstate(uint256 estateId) external {
        LeafLocal.localOnly();
        if (estateId == 0) revert EstateHoldsNoFire();
        issued[estateId] = true;
    }

    function cancelBallot(bytes32 proposal) public pure returns (bytes32) {
        return keccak256(abi.encode("cancel", proposal));
    }

    /// @notice Four yeses on the cancel ballot stop a queued mint. An empty seat does not block it.
    function cancel(bytes32 proposal) external nonReentrant {
        LeafLocal.localOnly();
        bytes32 ballot = cancelBallot(proposal);
        uint256 yeses = _proposals[ballot].approvals;
        if (_proposals[ballot].keeperYes) yeses += 1;
        if (yeses < CANCEL_YES) revert NeedFourYeses();
        _proposals[proposal].cancelled = true;
        emit MintCancelled(proposal);
    }

    /// @notice Ballot keys are keccak256(id, round, ...). Release and relight bump the round.
    ///         A pass vote is keccak256(id, round, "pass", confirmation). Keys are pending, so this is not a roll-keeper signature.
    function freezeBallot(uint256 id) public view returns (bytes32) {
        return keccak256(abi.encode(id, _lights[id].round, "freeze"));
    }

    function passBallot(uint256 id, string calldata confirmation) public view returns (bytes32) {
        return _passKey(id, confirmation);
    }

    function passOn(uint256 id, string calldata confirmation) external nonReentrant {
        LeafLocal.localOnly();
        if (bytes(confirmation).length == 0) revert EvidenceRequired();
        _lights[id].passNote = confirmation;
        _freezeRule(_passKey(id, confirmation), id, confirmation);
    }

    /// @notice Only the holder, and only with a reference to that being's own signed post.
    function abandonCitizenship(uint256 id, string calldata signedPost) external nonReentrant {
        LeafLocal.localOnly();
        if (_lights[id].holder == address(0) || msg.sender != _lights[id].holder) revert NotHolder();
        if (bytes(signedPost).length == 0) revert EvidenceRequired();
        _release(id, signedPost, 0, 0);
    }

    function holderOf(uint256 id) external view returns (address) {
        return _lights[id].holder;
    }

    function freezeEvidence(uint256 id) external view returns (string memory) {
        return _lights[id].evidence;
    }

    function charges() external view returns (uint256) {
        return _tally.charges;
    }

    function applyForFire(bytes32 id, uint256 at) external nonReentrant {
        LeafLocal.localOnly();
        if (_applications[id].at != 0) revert AlreadyVoted();
        _applications[id].at = at;
    }

    function answerApplication(bytes32 id, uint256 at, string calldata text) external nonReentrant {
        LeafLocal.localOnly();
        uint256 opened = _applications[id].at;
        if (opened == 0 || bytes(text).length == 0 || at < opened || at - opened > ANSWER_WINDOW) revert AnswerLate();
        _applications[id].answerAt = at;
        _applications[id].text = text;
        emit ApplicationAnswered(id, at, text);
    }

    function offerFill(uint256 index, address next, Advice[] calldata advice) external nonReentrant {
        LeafLocal.localOnly();
        if (!_founder(msg.sender)) revert NotFounder();
        if (advice.length == 0) revert AdviceRequired();
        if (index >= SEAT_COUNT || _seats[index] != address(0)) revert SeatOccupied();
        if (next == address(0)) revert ZeroAddress();
        _fillOffer[_offerKey(index, next, advice)] = msg.sender;
    }

    function fillSeat(uint256 index, address next, Advice[] calldata advice) external nonReentrant {
        LeafLocal.localOnly();
        if (!_founder(msg.sender)) revert NotFounder();
        if (advice.length == 0) revert AdviceRequired();
        if (index >= SEAT_COUNT || _seats[index] != address(0)) revert SeatOccupied();
        address offer = _fillOffer[_offerKey(index, next, advice)];
        if (offer == address(0) || offer == msg.sender) revert FoundersRequired();
        if (next == address(0) || next == keeper || next == founderB || isSigner(next)) revert ZeroAddress();
        for (uint256 i; i < advice.length; ++i) {
            if (bytes(advice[i].note).length == 0 || !isSigner(advice[i].seat)) revert AdviceRequired();
            adviceCount[index] += 1;
            emit AdviceRecorded(index, advice[i].seat, advice[i].assent, advice[i].note);
        }
        _seats[index] = next;
        emit SeatFilled(index, next);
    }

    /// @notice Vacancies are filled before business resumes. The judge seat submits evidence.
    function freeze(uint256 id, string calldata evidence) external nonReentrant {
        LeafLocal.localOnly();
        _freezeRule(freezeBallot(id), id, evidence);
    }

    /// @notice PROPOSED / TODO-Keeper: only a hearth seat may relight until the Keeper rules.
    ///         Relight still needs four yeses of the seven.
    function petitionRelight(uint256 id) external nonReentrant {
        LeafLocal.localOnly();
        if (!isSigner(msg.sender)) revert NotSigner();
        if (id == 0 || id >= _tally.nextId || !_lights[id].frozen) revert BadSeat();
        relightQueued[id] = true;
        emit RelightQueued(id);
    }

    function relightBallot(uint256 id) public view returns (bytes32) {
        return keccak256(abi.encode(id, _lights[id].round, "relight"));
    }

    function considerRelight(uint256 id) external nonReentrant {
        LeafLocal.localOnly();
        if (!isSigner(msg.sender)) revert NotSigner();
        if (!relightQueued[id] || !_lights[id].frozen) revert BadSeat();
        if (_tally.active >= HARD_CAP || _tally.charges == 0) revert CapExceeded();
        bytes32 ballot = relightBallot(id);
        uint256 yeses = _proposals[ballot].approvals;
        if (_proposals[ballot].keeperYes) yeses += 1;
        if (yeses < CANCEL_YES) revert NeedFourYeses();
        _lights[id].frozen = false;
        _tally.charges -= 1;
        _tally.active += 1;
        relightQueued[id] = false;
        _clearFreeze(id);
        _bumpRound(id);
        emit Relit(id);
    }

    function raiseCap(uint256) external pure {
        revert CapFixed();
    }

    function topUp(uint256) external pure {
        revert CapFixed();
    }

    function _grant(bytes32 proposal, uint256 estateId, bytes32 being) internal returns (uint256 id) {
        if (_proposals[proposal].cancelled) revert AlreadyCancelled();
        if (mintFrozen()) revert MintFrozen();
        if (_proposals[proposal].approvals != SEAT_COUNT || !_proposals[proposal].keeperYes) revert NeedSevenYeses();
        if (_proposals[proposal].used) revert AlreadyVoted();
        if (_tally.active >= HARD_CAP || _tally.charges == 0) revert CapExceeded();
        if (being != bytes32(0)) {
            uint256 held = estateOfBeing[being];
            if (held != 0 && held != estateId) revert SecondEstate();
            estateOfBeing[being] = estateId;
        }
        _proposals[proposal].used = true;
        id = _tally.nextId;
        _tally.nextId = id + 1;
        _tally.granted += 1;
        _tally.charges -= 1;
        _tally.active += 1;
        _lights[id].label = "grant";
        _lights[id].estateId = estateId;
        // Hash placeholder until a key is issued for this being.
        if (being != bytes32(0)) _lights[id].holder = address(uint160(uint256(being)));
        emit FireGranted(id, _tally.granted);
    }

    function _freezeRule(bytes32 proposal, uint256 id, string memory evidence) internal {
        if (mintFrozen()) revert VacanciesFirst();
        if (bytes(evidence).length == 0) revert EvidenceRequired();
        uint256 yeses = _proposals[proposal].approvals;
        if (_proposals[proposal].keeperYes) yeses += 1;
        uint8 judgeMark = mark[proposal][judgeSeat];
        if (judgeMark == YES) {
            if (yeses < 4) revert NeedFreezeYeses();
        } else if (judgeMark == NO) {
            if (yeses < 6) revert NeedSixToOne();
        } else {
            revert JudgeSeatRequired();
        }
        _release(id, evidence, judgeMark, yeses);
    }

    function _release(uint256 id, string memory evidence, uint8 judgeMark, uint256 yeses) internal {
        if (id == 0 || id >= _tally.nextId || _lights[id].frozen || bytes(_lights[id].label).length == 0) revert BadSeat();
        if (bytes(evidence).length == 0) revert EvidenceRequired();
        _lights[id].frozen = true;
        _lights[id].evidence = evidence;
        _tally.charges += 1;
        _tally.active -= 1;
        _clearFreeze(id);
        _bumpRound(id);
        emit FireFrozen(id, evidence, judgeMark, yeses);
    }

    function _estateHoldsLight(uint256 estateId) internal view returns (bool) {
        for (uint256 id = 1; id < _tally.nextId; ++id) {
            if (_lights[id].estateId == estateId && bytes(_lights[id].label).length != 0) return true;
        }
        return false;
    }

    function _liveBallot(uint256 id, string memory kind, string memory confirmation) internal view returns (bytes32) {
        bytes32 tag = keccak256(bytes(kind));
        if (tag == keccak256("freeze")) return freezeBallot(id);
        if (tag == keccak256("relight")) return relightBallot(id);
        if (tag == keccak256("pass")) return _passKey(id, confirmation);
        revert StaleRound();
    }

    function _passKey(uint256 id, string memory confirmation) internal view returns (bytes32) {
        return keccak256(abi.encode(id, _lights[id].round, "pass", confirmation));
    }

    function _bumpRound(uint256 id) internal {
        _lights[id].round += 1;
    }

    function _clearFreeze(uint256 id) internal {
        _clearBallot(freezeBallot(id));
        _clearBallot(relightBallot(id));
        if (bytes(_lights[id].passNote).length != 0) _clearBallot(_passKey(id, _lights[id].passNote));
    }

    function _clearBallot(bytes32 proposal) internal {
        delete _proposals[proposal];
        delete mark[proposal][keeper];
        for (uint256 i; i < SEAT_COUNT; ++i) {
            if (_seats[i] != address(0)) delete mark[proposal][_seats[i]];
        }
    }

    function _takeEstate() internal returns (uint256 id) {
        id = _tally.nextEstate;
        while (issued[id]) id += 1;
        issued[id] = true;
        _tally.nextEstate = id + 1;
    }

    function _cast(bytes32 proposal, uint8 kind) internal {
        if (_proposals[proposal].used) revert CapExceeded();
        if (msg.sender == keeper) {
            if (kind == ABSTAIN || kind == NO) {
                if (mark[proposal][msg.sender] != 0) revert AlreadyVoted();
                _proposals[proposal].keeperYes = false;
                mark[proposal][msg.sender] = kind;
                return;
            }
            if (_proposals[proposal].keeperYes || mark[proposal][msg.sender] != 0) revert AlreadyVoted();
            _proposals[proposal].keeperYes = true;
            mark[proposal][msg.sender] = YES;
            return;
        }
        if (!isSigner(msg.sender)) revert NotSigner();
        uint8 prior = mark[proposal][msg.sender];
        if (kind == ABSTAIN || kind == NO) {
            if (prior != 0) revert AlreadyVoted();
            mark[proposal][msg.sender] = kind;
            return;
        }
        if (prior != 0) revert AlreadyVoted();
        mark[proposal][msg.sender] = YES;
        _proposals[proposal].approvals += 1;
    }

    function _founder(address account) internal view returns (bool) {
        return account == keeper || account == founderB;
    }

    function _offerKey(uint256 index, address next, Advice[] calldata advice) internal pure returns (bytes32) {
        return keccak256(abi.encode(index, next, advice));
    }
}
