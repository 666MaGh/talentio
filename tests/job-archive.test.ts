import { archiveBlockMessage, isOpenStage } from "../lib/stages";
import assert from "node:assert/strict";
import { describe, test } from "node:test";

describe("archive guard", () => {
  test("only Hired and Rejected are settled", () => {
    assert.equal(isOpenStage("NEW"), true);
    assert.equal(isOpenStage("INTERVIEW"), true);
    assert.equal(isOpenStage("OFFER"), true);
    assert.equal(isOpenStage("HIRED"), false);
    assert.equal(isOpenStage("REJECTED"), false);
    assert.equal(isOpenStage("SOMETHING_ELSE"), false);
  });

  test("no open applications: archiving allowed", () => {
    assert.equal(archiveBlockMessage(0), null);
  });

  test("open applications: archiving refused with counts", () => {
    assert.match(archiveBlockMessage(1) ?? "", /1 application that has not been hired or rejected/);
    assert.match(archiveBlockMessage(3) ?? "", /3 applications that have not been hired or rejected/);
  });
});
