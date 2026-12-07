// SPDX-License-Identifier: MIT
// SIMULATION / NOT DEPLOYED
pragma solidity 0.8.28;

/// @notice Floors the audit holds the reference mint to.
///         Bill 4 §5, as this mint enforces it: every council seat must be
///         filled before a grant (minActiveSeats = 6). Cancel keeps a lower
///         quorum floor of 4 and still runs while a seat is empty.
///         Sealed GRANT_7 waits at two empty seats. This mint still requires
///         every seat filled. The node fuzzer checks the sealed rule.
///         This library checks the contract.
library AuditConstants {
    uint256 internal constant MIN_ACTIVE_SEATS = 6;
    uint256 internal constant QUORUM_FLOOR = 4;
    uint256 internal constant GRANT_YESES = 7;
    uint256 internal constant HARD_CAP = 142;
    uint256 internal constant PINNED_LEAF = 0;
    uint256 internal constant ESTATE_ZERO = 0;
}
