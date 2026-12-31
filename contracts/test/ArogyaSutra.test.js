import { expect } from "chai";
import hre from "hardhat";

const { ethers } = hre;

describe("ArogyaSutra", function () {
  async function deployFixture() {
    const [, patient, doctor, insurer] = await ethers.getSigners();
    const ArogyaSutra = await ethers.getContractFactory("ArogyaSutra");
    const arogyaSutra = await ArogyaSutra.deploy();
    await arogyaSutra.waitForDeployment();
    return { arogyaSutra, patient, doctor, insurer };
  }

  it("registers Patient, Doctor, and InsuranceProvider", async function () {
    const { arogyaSutra, patient, doctor, insurer } = await deployFixture();

    await arogyaSutra
      .connect(patient)
      .register(1, "Rohith Dondti", "rohith@gmail.com", 21);
    await arogyaSutra
      .connect(doctor)
      .register(2, "Dr. Aishwarya Dhakar", "aishwarya@gmail.com", 0);
    await arogyaSutra
      .connect(insurer)
      .register(3, "Policy Bazaar", "bazaar@gmail.com", 0);

    const pUser = await arogyaSutra.users(patient.address);
    expect(pUser.name).to.equal("Rohith Dondti");
    expect(pUser.designation).to.equal(1n);

    const insurers = await arogyaSutra.getAllInsurers();
    expect(insurers.length).to.equal(1);
    expect(insurers[0].name).to.equal("Policy Bazaar");
  });

  it("allows patient to share & revoke access by doctor email and doctor to diagnose", async function () {
    const { arogyaSutra, patient, doctor } = await deployFixture();

    await arogyaSutra
      .connect(patient)
      .register(1, "Rohith Dondti", "rohith@gmail.com", 21);
    await arogyaSutra
      .connect(doctor)
      .register(2, "Dr. Aishwarya Dhakar", "aishwarya@gmail.com", 0);

    await arogyaSutra.connect(patient).grantAccessByEmail("aishwarya@gmail.com");
    expect(
      await arogyaSutra.doctorAccess(patient.address, doctor.address),
    ).to.equal(true);

    await arogyaSutra
      .connect(doctor)
      .addDiagnosis(
        patient.address,
        "Migraine",
        "Medicines, consultation",
        10000,
        "QmPrescriptionCid",
      );

    const records = await arogyaSutra.getPatientRecords(patient.address);
    expect(records.length).to.equal(1);
    expect(records[0].disease).to.equal("Migraine");
    expect(records[0].charges).to.equal(10000n);

    const txs = await arogyaSutra.getUserTransactions(patient.address);
    expect(txs.length).to.equal(1);
    expect(txs[0].status).to.equal(0n); // Pending

    await arogyaSutra.connect(patient).payBill(0, {
      value: 10000n * 10n ** 12n,
    });
    const updatedTxs = await arogyaSutra.getUserTransactions(patient.address);
    expect(updatedTxs[0].status).to.equal(1n); // Settled

    await arogyaSutra.connect(patient).revokeAccess(doctor.address);
    expect(
      await arogyaSutra.doctorAccess(patient.address, doctor.address),
    ).to.equal(false);
  });

  it("supports creating policy, buying policy, and approving insurance claim", async function () {
    const { arogyaSutra, patient, doctor, insurer } = await deployFixture();

    await arogyaSutra
      .connect(patient)
      .register(1, "Prachi Nandi", "prachi@gmail.com", 21);
    await arogyaSutra
      .connect(doctor)
      .register(2, "Dr. Aishwarya", "aishwarya@gmail.com", 0);
    await arogyaSutra
      .connect(insurer)
      .register(3, "Policy Bazaar", "bazaar@gmail.com", 0);

    await arogyaSutra
      .connect(insurer)
      .createPolicy("AMD Health Insurance", 150000, 15000, 1);

    await arogyaSutra.connect(patient).buyPolicy(0, {
      value: 15000n * 10n ** 12n,
    });

    const pPol = await arogyaSutra.patientPolicies(patient.address);
    expect(pPol.active).to.equal(true);
    expect(pPol.remainingCover).to.equal(150000n);

    await arogyaSutra.connect(patient).grantAccessByEmail("aishwarya@gmail.com");
    await arogyaSutra
      .connect(doctor)
      .addDiagnosis(
        patient.address,
        "Dengue",
        "Hospitalization",
        25000,
        "QmCid",
      );

    const claims = await arogyaSutra.getInsurerClaims(insurer.address);
    expect(claims.length).to.equal(1);
    expect(claims[0].amount).to.equal(25000n);

    await arogyaSutra.connect(insurer).approveClaim(0);
    const updatedClaims = await arogyaSutra.getInsurerClaims(insurer.address);
    expect(updatedClaims[0].status).to.equal(1n); // Approved

    const updatedPol = await arogyaSutra.patientPolicies(patient.address);
    expect(updatedPol.remainingCover).to.equal(125000n);
  });
});
