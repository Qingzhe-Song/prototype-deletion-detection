import { fixtures } from './fixtures.js';

const [fixtureId, pathJson, applyFlag] = process.argv.slice(2);
if (!Object.hasOwn(fixtures, fixtureId)) {
  process.stderr.write(`Unknown fixture: ${fixtureId}\n`);
  process.exitCode = 2;
} else {
  const fixtureModule = await import(fixtures[fixtureId].module);
  const fixture = fixtureModule.createFixture();
  const before = Object.getOwnPropertyNames(fixture.prototype);
  let operationError = null;
  if (applyFlag === 'apply') {
    try {
      fixture.apply(JSON.parse(pathJson));
    } catch (error) {
      operationError = `${error.name}: ${error.message}`;
    }
  }
  const after = Object.getOwnPropertyNames(fixture.prototype);
  let decision;
  try {
    decision = fixture.decision();
  } catch (error) {
    decision = `${error.name}: ${error.message}`;
  }
  process.stdout.write(JSON.stringify({ before, after, decision, operationError }));
}
