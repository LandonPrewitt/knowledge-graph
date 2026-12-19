import assert from "node:assert/strict";
import test from "node:test";
import {
  confirmDialogKeyAction,
  doubleClickTarget,
  isUnconnectedPair,
  shouldTriggerBackspaceDelete,
  toggleConcept,
} from "../src/engine/selection";

test("Shift selects in order and ignores a third concept", () => {
  const single = toggleConcept("", "", "a");
  assert.deepEqual(single, ["a", ""]);
  const pair = toggleConcept(...single, "b");
  assert.deepEqual(pair, ["a", "b"]);
  assert.deepEqual(toggleConcept(...pair, "c"), pair);
});

test("Shift toggles either endpoint and never duplicates a concept", () => {
  assert.deepEqual(toggleConcept("a", "b", "a"), ["b", ""]);
  assert.deepEqual(toggleConcept("a", "b", "b"), ["a", ""]);
  assert.deepEqual(toggleConcept("a", "", "a"), ["", ""]);
});

test("double-click focuses the same node with auto-focus off", () => {
  assert.equal(doubleClickTarget("a", "a", 2, true, false), "a");
  assert.equal(doubleClickTarget("a", "b", 2, true, false), "");
});

test("auto-focus can move the first node away before the second release", () => {
  assert.equal(doubleClickTarget("group", "", 2, true, true), "group");
  assert.equal(doubleClickTarget("a", "b", 2, true, true), "a");
});

test("single clicks, drags, background, Shift and path picks cannot start focus", () => {
  assert.equal(doubleClickTarget("a", "a", 1, true, true), "");
  assert.equal(doubleClickTarget("", "a", 2, true, true), "");
  assert.equal(doubleClickTarget("", "", 2, true, false), "");
  assert.equal(doubleClickTarget("a", "a", 2, false, true), "");
});

test("isUnconnectedPair is true only for two distinct nodes without a direct edge", () => {
  const edges = [
    { from: "eval", to: "hallucination" },
    { from: "llm", to: "hallucination" },
  ];
  assert.equal(isUnconnectedPair("hallucination", "overfitting", edges), true);
  assert.equal(isUnconnectedPair("overfitting", "hallucination", edges), true);
  assert.equal(isUnconnectedPair("hallucination", "overfitting", []), true);

  // Existing direct connection in either direction keeps normal pair behavior.
  assert.equal(isUnconnectedPair("eval", "hallucination", edges), false);
  assert.equal(isUnconnectedPair("hallucination", "eval", edges), false);

  // Single selection, cleared pair, or identical endpoints do not hide edges.
  assert.equal(isUnconnectedPair("hallucination", "", edges), false);
  assert.equal(isUnconnectedPair("", "overfitting", edges), false);
  assert.equal(isUnconnectedPair("hallucination", "hallucination", edges), false);
});

test("Backspace shortcut triggers only for an editable, unobstructed selection", () => {
  const ready = { canDelete: true, isDragging: false, hasModal: false, isEditableTarget: false };
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace" }, ready), true);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace", repeat: true }, ready), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Delete" }, ready), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace", metaKey: true }, ready), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace", ctrlKey: true }, ready), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace", altKey: true }, ready), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace", shiftKey: true }, ready), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace", isComposing: true }, ready), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace", defaultPrevented: true }, ready), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace" }, { ...ready, canDelete: false }), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace" }, { ...ready, isDragging: true }), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace" }, { ...ready, hasModal: true }), false);
  assert.equal(shouldTriggerBackspaceDelete({ key: "Backspace" }, { ...ready, isEditableTarget: true }), false);
});

test("delete confirmation modal confirms on Backspace or Enter, cancels on Escape, and ignores repeats", () => {
  const keys = ["Backspace", "Enter"] as const;
  assert.equal(confirmDialogKeyAction({ key: "Backspace" }, keys), "confirm");
  assert.equal(confirmDialogKeyAction({ key: "Backspace" }, keys, "confirm"), "confirm");
  assert.equal(confirmDialogKeyAction({ key: "Backspace" }, keys, "cancel"), "confirm");
  assert.equal(confirmDialogKeyAction({ key: "Enter" }, keys), "confirm");
  assert.equal(confirmDialogKeyAction({ key: "Enter" }, keys, "confirm"), "confirm");
  assert.equal(confirmDialogKeyAction({ key: "Enter" }, keys, "cancel"), "cancel");
  assert.equal(confirmDialogKeyAction({ key: " " }, keys, "confirm"), null);
  assert.equal(confirmDialogKeyAction({ key: " " }, keys, "cancel"), null);
  assert.equal(confirmDialogKeyAction({ key: "Escape" }, keys), "cancel");
  assert.equal(confirmDialogKeyAction({ key: "Escape" }), "cancel");
  assert.equal(confirmDialogKeyAction({ key: "Backspace", repeat: true }, keys), null);
  assert.equal(confirmDialogKeyAction({ key: "Enter", repeat: true }, keys), null);
  assert.equal(confirmDialogKeyAction({ key: "Enter", shiftKey: true }, keys), null);
  assert.equal(confirmDialogKeyAction({ key: "Backspace", metaKey: true }, keys), null);
  assert.equal(confirmDialogKeyAction({ key: "Enter", isComposing: true }, keys), null);
  assert.equal(confirmDialogKeyAction({ key: "a" }, keys), null);
  assert.equal(confirmDialogKeyAction({ key: "Backspace" }), null);
  assert.equal(confirmDialogKeyAction({ key: "Enter" }, undefined, "cancel"), null);
  assert.equal(confirmDialogKeyAction({ key: "Enter" }, undefined, "confirm"), null);
});

test("confirm dialog arrow keys switch focus between Cancel and Confirm in all dialogs", () => {
  for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
    assert.equal(confirmDialogKeyAction({ key }, undefined, "confirm"), "focus-cancel");
    assert.equal(confirmDialogKeyAction({ key }, undefined, "cancel"), "focus-confirm");
    assert.equal(confirmDialogKeyAction({ key }, ["Backspace", "Enter"], "confirm"), "focus-cancel");
    assert.equal(confirmDialogKeyAction({ key }, ["Backspace", "Enter"], "cancel"), "focus-confirm");
  }
  assert.equal(confirmDialogKeyAction({ key: "ArrowLeft" }, undefined, null), "focus-cancel");
  assert.equal(confirmDialogKeyAction({ key: "ArrowUp" }, undefined, null), "focus-cancel");
  assert.equal(confirmDialogKeyAction({ key: "ArrowRight" }, undefined, null), "focus-confirm");
  assert.equal(confirmDialogKeyAction({ key: "ArrowDown" }, undefined, null), "focus-confirm");

  assert.equal(confirmDialogKeyAction({ key: "ArrowLeft", repeat: true }, undefined, "confirm"), null);
  assert.equal(confirmDialogKeyAction({ key: "ArrowLeft", altKey: true }, undefined, "confirm"), null);
  assert.equal(confirmDialogKeyAction({ key: "ArrowRight", metaKey: true }, undefined, "cancel"), null);
  assert.equal(confirmDialogKeyAction({ key: "ArrowLeft", ctrlKey: true }, undefined, "confirm"), null);
  assert.equal(confirmDialogKeyAction({ key: "ArrowRight", shiftKey: true }, undefined, "cancel"), null);
  assert.equal(confirmDialogKeyAction({ key: "ArrowLeft", isComposing: true }, undefined, "confirm"), null);
  assert.equal(confirmDialogKeyAction({ key: "ArrowLeft", defaultPrevented: true }, undefined, "confirm"), null);
});
