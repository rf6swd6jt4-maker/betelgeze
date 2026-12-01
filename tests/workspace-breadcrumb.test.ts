import assert from "node:assert/strict"
import test from "node:test"
import { workspaceBreadcrumbParents } from "../lib/workspace-breadcrumb.ts"
import { workspaceTabRecordParent, workspaceTabRecordTitleForUrl, workspaceTabTitleForUrl } from "../lib/workspace-tabs.ts"

const id = "0f8fad5b-d9cb-469f-a165-70867728950e"
const other = "7c9e6679-7425-40de-944b-e07fc1f90ae7"
const parts = (url: string, parent?: string) => workspaceBreadcrumbParents(url, "scaylup", parent).map((part) => [part.label, part.href])

test("a SignalHouse number sits under Settings and SignalHouse", () => {
    assert.deepEqual(parts(`/scaylup/settings/signalhouse/numbers/${id}`), [["Settings", "/scaylup/settings"], ["SignalHouse", "/scaylup/settings/signalhouse"]])
    assert.deepEqual(parts("/scaylup/settings/signalhouse"), [["Settings", "/scaylup/settings"]])
    assert.deepEqual(parts("/scaylup/settings"), [])
    assert.equal(workspaceTabTitleForUrl("/scaylup/settings/signalhouse", "scaylup"), "SignalHouse")
    assert.equal(workspaceTabRecordTitleForUrl(`/scaylup/settings/signalhouse/numbers/${id}`, "scaylup", "+1 (817) 969-0523"), "+1 (817) 969-0523")
})

test("Admin is reached from Settings, and its records sit under their section", () => {
    assert.deepEqual(parts("/scaylup/admin"), [["Settings", "/scaylup/settings"]])
    assert.deepEqual(parts("/scaylup/admin/maintenance"), [["Settings", "/scaylup/settings"], ["Admin", "/scaylup/admin"]])
    assert.deepEqual(parts(`/scaylup/admin/okrs/${id}`), [["Settings", "/scaylup/settings"], ["Admin", "/scaylup/admin"], ["OKRs", "/scaylup/admin/okrs"]])
    assert.equal(workspaceTabTitleForUrl("/scaylup/admin/activity", "scaylup"), "Activity")
})

test("Library sections and their records lead back to Library", () => {
    assert.deepEqual(parts("/scaylup/assets"), [["Library", "/scaylup/work-items"]])
    assert.deepEqual(parts(`/scaylup/notes/${id}`), [["Library", "/scaylup/work-items"], ["Notes", "/scaylup/notes"]])
    assert.equal(workspaceBreadcrumbParents("/scaylup/assets", "scaylup")[0].root, true)
})

test("a campaign's records name the campaign the page reports, or its kind", () => {
    assert.deepEqual(parts(`/scaylup/campaigns/${id}/flows/${other}`, "Spring roofing"), [["Campaigns", "/scaylup/campaigns"], ["Spring roofing", `/scaylup/campaigns/${id}?tab=flows`]])
    assert.deepEqual(parts(`/scaylup/campaigns/${id}/leads/${other}`), [["Campaigns", "/scaylup/campaigns"], ["Campaign", `/scaylup/campaigns/${id}`]])
    assert.deepEqual(parts(`/scaylup/campaigns/${id}`), [["Campaigns", "/scaylup/campaigns"]])
    assert.equal(workspaceTabRecordTitleForUrl(`/scaylup/campaigns/${id}/flows/${other}`, "scaylup", "Welcome texts"), "Welcome texts")
})

test("destinations themselves and unknown addresses have nothing above them", () => {
    for (const url of ["/scaylup/queue", "/scaylup/relationships", "/scaylup/staff", "/scaylup/campaigns", "/other/settings/signalhouse", "/scaylup/settings/signalhouse/numbers"]) assert.deepEqual(parts(url), [], url)
    assert.deepEqual(parts("/scaylup/queue/attention"), [["Today", "/scaylup/queue"]])
    assert.deepEqual(parts(`/scaylup/staff/${id}`), [["Staff", "/scaylup/staff"]])
})

test("a reported parent counts only while its page is the one shown", () => {
    const recordTitle = { url: `/scaylup/campaigns/${id}/flows/${other}`, title: "Welcome texts", parent: "Spring roofing" }
    assert.equal(workspaceTabRecordParent({ url: `/scaylup/campaigns/${id}/flows/${other}?step=2`, recordTitle }), "Spring roofing")
    assert.equal(workspaceTabRecordParent({ url: `/scaylup/campaigns/${id}`, recordTitle }), null)
})
