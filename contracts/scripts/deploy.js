import pkg from "hardhat";
const { ethers } = pkg;

async function main() {
  const MediChain = await ethers.getContractFactory("MediChain");
  const medichain = await MediChain.deploy();

  await medichain.waitForDeployment();

  console.log(`MediChain deployed to: ${await medichain.getAddress()}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
