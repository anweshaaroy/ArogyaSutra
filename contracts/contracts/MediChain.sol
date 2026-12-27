// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract MediChain {
    struct MedicalRecord {
        string ipfsCid;
        string fileName;
        string category;
        bytes32 fileHash;
        uint256 timestamp;
        address patient;
        address uploadedBy;
        string ownerEncryptedKey;
        bool isOwnerKeyRsa;
    }

    struct DoctorProfile {
        string name;
        string specialty;
        bool isVerified;
    }

    struct AccessLog {
        address doctor;
        uint256 recordId;
        uint256 timestamp;
    }

    address public admin;
    mapping(address => DoctorProfile) public doctorProfiles;
    mapping(address => string) public encryptionPublicKeys;
    mapping(address => string) public encryptedPrivateKeys;
    MedicalRecord[] public records;

    // recordId => doctor => hasPermission
    mapping(uint256 => mapping(address => bool)) public permissions;
    // recordId => doctor => expiry timestamp (0 = permanent)
    mapping(uint256 => mapping(address => uint256)) public permissionExpiry;
    // recordId => doctor => RSA-OAEP wrapped AES file key
    mapping(uint256 => mapping(address => string)) public sharedEncryptedKeys;

    AccessLog[] public accessLogs;

    event RecordUploaded(
        uint256 indexed recordId,
        address indexed patient,
        address indexed uploadedBy,
        string category
    );
    event AccessGranted(
        uint256 indexed recordId,
        address indexed doctor,
        uint256 expiresAt
    );
    event AccessRevoked(uint256 indexed recordId, address indexed doctor);
    event RecordAccessed(uint256 indexed recordId, address indexed doctor);
    event DoctorVerified(
        address indexed doctor,
        string name,
        string specialty
    );
    event DoctorRevoked(address indexed doctor);
    event EncryptionKeysRegistered(address indexed user);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can call this function");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    function registerEncryptionKeys(
        string memory _publicKey,
        string memory _encryptedPrivateKey
    ) public {
        require(bytes(_publicKey).length > 0, "Public key cannot be empty");
        require(
            bytes(_encryptedPrivateKey).length > 0,
            "Encrypted private key cannot be empty"
        );
        encryptionPublicKeys[msg.sender] = _publicKey;
        encryptedPrivateKeys[msg.sender] = _encryptedPrivateKey;
        emit EncryptionKeysRegistered(msg.sender);
    }

    function verifiedDoctors(address _doctor) public view returns (bool) {
        return doctorProfiles[_doctor].isVerified;
    }

    function verifyDoctor(
        address _doctor,
        string memory _name,
        string memory _specialty
    ) public onlyAdmin {
        require(_doctor != address(0), "Invalid doctor address");
        doctorProfiles[_doctor] = DoctorProfile({
            name: bytes(_name).length > 0 ? _name : "Verified Doctor",
            specialty: bytes(_specialty).length > 0 ? _specialty : "General",
            isVerified: true
        });
        emit DoctorVerified(
            _doctor,
            doctorProfiles[_doctor].name,
            doctorProfiles[_doctor].specialty
        );
    }

    function revokeDoctor(address _doctor) public onlyAdmin {
        doctorProfiles[_doctor].isVerified = false;
        emit DoctorRevoked(_doctor);
    }

    function uploadRecord(
        string memory _cid,
        string memory _fileName,
        string memory _category,
        bytes32 _fileHash,
        string memory _ownerEncryptedKey
    ) public {
        require(bytes(_cid).length > 0, "CID cannot be empty");
        require(_fileHash != bytes32(0), "File hash cannot be empty");
        require(
            bytes(_ownerEncryptedKey).length > 0,
            "Encrypted key cannot be empty"
        );

        uint256 recordId = records.length;
        string memory category = bytes(_category).length > 0
            ? _category
            : "General";

        records.push(
            MedicalRecord({
                ipfsCid: _cid,
                fileName: _fileName,
                category: category,
                fileHash: _fileHash,
                timestamp: block.timestamp,
                patient: msg.sender,
                uploadedBy: msg.sender,
                ownerEncryptedKey: _ownerEncryptedKey,
                isOwnerKeyRsa: false
            })
        );
        emit RecordUploaded(recordId, msg.sender, msg.sender, category);
    }

    function uploadRecordForPatient(
        address _patient,
        string memory _cid,
        string memory _fileName,
        string memory _category,
        bytes32 _fileHash,
        string memory _patientRsaEncryptedKey,
        string memory _doctorRsaEncryptedKey
    ) public {
        require(
            doctorProfiles[msg.sender].isVerified,
            "Only verified doctors can issue records"
        );
        require(_patient != address(0), "Invalid patient address");
        require(
            bytes(encryptionPublicKeys[_patient]).length > 0,
            "Patient has not enabled encrypted inbox"
        );
        require(bytes(_cid).length > 0, "CID cannot be empty");
        require(_fileHash != bytes32(0), "File hash cannot be empty");
        require(
            bytes(_patientRsaEncryptedKey).length > 0 &&
                bytes(_doctorRsaEncryptedKey).length > 0,
            "Encrypted keys required"
        );

        uint256 recordId = records.length;
        string memory category = bytes(_category).length > 0
            ? _category
            : "Prescription";

        records.push(
            MedicalRecord({
                ipfsCid: _cid,
                fileName: _fileName,
                category: category,
                fileHash: _fileHash,
                timestamp: block.timestamp,
                patient: _patient,
                uploadedBy: msg.sender,
                ownerEncryptedKey: _patientRsaEncryptedKey,
                isOwnerKeyRsa: true
            })
        );

        // Issuing doctor retains access unless patient revokes it
        permissions[recordId][msg.sender] = true;
        permissionExpiry[recordId][msg.sender] = 0;
        sharedEncryptedKeys[recordId][msg.sender] = _doctorRsaEncryptedKey;

        emit RecordUploaded(recordId, _patient, msg.sender, category);
        emit AccessGranted(recordId, msg.sender, 0);
    }

    function grantAccess(
        uint256 _recordId,
        address _doctor,
        uint256 _durationSeconds,
        string memory _encryptedKey
    ) public {
        require(_recordId < records.length, "Record does not exist");
        require(
            records[_recordId].patient == msg.sender,
            "Only patient owner can grant access"
        );
        require(
            doctorProfiles[_doctor].isVerified,
            "Can only grant access to verified doctors"
        );
        require(
            bytes(_encryptedKey).length > 0,
            "Encrypted key for doctor required"
        );

        permissions[_recordId][_doctor] = true;
        uint256 expiresAt = _durationSeconds > 0
            ? block.timestamp + _durationSeconds
            : 0;
        permissionExpiry[_recordId][_doctor] = expiresAt;
        sharedEncryptedKeys[_recordId][_doctor] = _encryptedKey;

        emit AccessGranted(_recordId, _doctor, expiresAt);
    }

    function revokeAccess(uint256 _recordId, address _doctor) public {
        require(_recordId < records.length, "Record does not exist");
        require(
            records[_recordId].patient == msg.sender,
            "Only patient owner can revoke access"
        );

        permissions[_recordId][_doctor] = false;
        permissionExpiry[_recordId][_doctor] = 0;
        delete sharedEncryptedKeys[_recordId][_doctor];
        emit AccessRevoked(_recordId, _doctor);
    }

    function hasAccess(
        uint256 _recordId,
        address _doctor
    ) public view returns (bool) {
        if (_recordId >= records.length) return false;
        if (!doctorProfiles[_doctor].isVerified) return false;
        if (!permissions[_recordId][_doctor]) return false;

        uint256 expiry = permissionExpiry[_recordId][_doctor];
        if (expiry != 0 && block.timestamp > expiry) {
            return false;
        }
        return true;
    }

    function getRecord(
        uint256 _recordId
    ) public returns (MedicalRecord memory) {
        require(_recordId < records.length, "Record does not exist");
        MedicalRecord memory record = records[_recordId];

        bool isOwner = (record.patient == msg.sender);
        bool isPermittedDoctor = hasAccess(_recordId, msg.sender);

        require(
            isOwner || isPermittedDoctor,
            "Not authorized or access expired"
        );

        if (isPermittedDoctor && !isOwner) {
            accessLogs.push(
                AccessLog({
                    doctor: msg.sender,
                    recordId: _recordId,
                    timestamp: block.timestamp
                })
            );
            emit RecordAccessed(_recordId, msg.sender);
        }

        return record;
    }

    function getMyRecords() public view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < records.length; i++) {
            if (records[i].patient == msg.sender) {
                count++;
            }
        }

        uint256[] memory myRecordIds = new uint256[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < records.length; i++) {
            if (records[i].patient == msg.sender) {
                myRecordIds[index] = i;
                index++;
            }
        }
        return myRecordIds;
    }

    function getRecordsCount() public view returns (uint256) {
        return records.length;
    }

    function getAccessLogsCount() public view returns (uint256) {
        return accessLogs.length;
    }
}
