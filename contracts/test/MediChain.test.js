import { expect } from "chai";
import hre from "hardhat";

const { ethers } = hre;

describe("MediChain", function () {
  async function deployFixture() {
    const [, patient, doctor, insurer] = await ethers.getSigners();
    const MediChain = await ethers.getContractFactory("MediChain");
    const medichain = await MediChain.deploy();
    await medichain.waitForDeployment();
    return { medichain, patient, doctor, insurer };
  }

  it("registers Patient, Doctor, and InsuranceProvider", async function () {
    const { medichain, patient, doctor, insurer } = await deployFixture();

    await medichain
      .connect(patient)
      .register(1, "Rohith Dondti", "rohith@gmail.com", 21);
    await medichain
      .connect(doctor)
      .register(2, "Dr. Aishwarya Dhakar", "aishwarya@gmail.com", 0);
    await medichain
      .connect(insurer)
      .register(3, "Policy Bazaar", "bazaar@gmail.com", 0);

    const pUser = await medichain.users(patient.address);
    expect(pUser.name).to.equal("Rohith Dondti");
    expect(pUser.designation).to.equal(1n);

    const insurers = await medichain.getAllInsurers();
    expect(insurers.length).to.equal(1);
    expect(insurers[0].name).to.equal("Policy Bazaar");
  });

  it("allows patient to share & revoke access by doctor email and doctor to diagnose", async function () {
    const { medichain, patient, doctor } = await deployFixture();

    await medichain
      .connect(patient)
      .register(1, "Rohith Dondti", "rohith@gmail.com", 21);
    await medichain
      .connect(doctor)
      .register(2, "Dr. Aishwarya Dhakar", "aishwarya@gmail.com", 0);

    await medichain.connect(patient).grantAccessByEmail("aishwarya@gmail.com");
    expect(
      await medichain.doctorAccess(patient.address, doctor.address),
    ).to.equal(true);

    await medichain
      .connect(doctor)
      .addDiagnosis(
        patient.address,
        "Migraine",
        "Medicines, consultation",
        10000,
        "QmPrescriptionCid",
      );

    const records = await medichain.getPatientRecords(patient.address);
    expect(records.length).to.equal(1);
    expect(records[0].disease).to.equal("Migraine");
    expect(records[0].charges).to.equal(10000n);

    const txs = await medichain.getUserTransactions(patient.address);
    expect(txs.length).to.equal(1);
    expect(txs[0].status).to.equal(0n); // Pending

    await medichain.connect(patient).payBill(0, {
      value: 10000n * 10n ** 12n,
    });
    const updatedTxs = await medichain.getUserTransactions(patient.address);
    expect(updatedTxs[0].status).to.equal(1n); // Settled

    await medichain.connect(patient).revokeAccess(doctor.address);
    expect(
      await medichain.doctorAccess(patient.address, doctor.address),
    ).to.equal(false);
  });

  it("supports creating policy, buying policy, and approving insurance claim", async function () {
    const { medichain, patient, doctor, insurer } = await deployFixture();

    await medichain
      .connect(patient)
      .register(1, "Prachi Nandi", "prachi@gmail.com", 21);
    await medichain
      .connect(doctor)
      .register(2, "Dr. Aishwarya", "aishwarya@gmail.com", 0);
    await medichain
      .connect(insurer)
      .register(3, "Policy Bazaar", "bazaar@gmail.com", 0);

    await medichain
      .connect(insurer)
      .createPolicy("AMD Health Insurance", 150000, 15000, 1);

    await medichain.connect(patient).buyPolicy(0, {
      value: 15000n * 10n ** 12n,
    });

    const pPol = await medichain.patientPolicies(patient.address);
    expect(pPol.active).to.equal(true);
    expect(pPol.remainingCover).to.equal(150000n);

    await medichain.connect(patient).grantAccessByEmail("aishwarya@gmail.com");
    await medichain
      .connect(doctor)
      .addDiagnosis(
        patient.address,
        "Dengue",
        "Hospitalization",
        25000,
        "QmCid",
      );

    const claims = await medichain.getInsurerClaims(insurer.address);
    expect(claims.length).to.equal(1);
    expect(claims[0].amount).to.equal(25000n);

    await medichain.connect(insurer).approveClaim(0);
    const updatedClaims = await medichain.getInsurerClaims(insurer.address);
    expect(updatedClaims[0].status).to.equal(1n); // Approved

    const updatedPol = await medichain.patientPolicies(patient.address);
    expect(updatedPol.remainingCover).to.equal(125000n);
  });
});
