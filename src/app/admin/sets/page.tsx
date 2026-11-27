import { requirePermission, currentAdmin } from "../session.ts";
import { listSets } from "../../../lib/setStore.ts";
import { listItems } from "../../../lib/itemStore.ts";
import { can } from "../../../lib/permissions.ts";
import { createRetailSet, archiveRetailSet, restoreRetailSet, saveSet } from "./actions.ts";
import { MAX_DESCRIPTION_LENGTH } from "../../../lib/validation.ts";
import { setWarnings } from "../../../lib/catalogEdits.ts";
import type { Item, RetailSet } from "../../../lib/types.ts";

export const dynamic = "force-dynamic";
const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

const fieldsetStyle = { border: "1px solid var(--line)", borderRadius: "var(--radius)", padding: "0.8rem", display: "grid", gap: "0.4rem" } as const;

// Pieces that can be ticked for this set: the ones already in it (whatever their status, so an
// old set can be fixed) plus pieces in stock that no other live set holds.
function choicesFor(set: RetailSet, available: Item[], live: RetailSet[], items: Map<string, Item>): Item[] {
  const taken = new Set(live.filter((s) => s.id !== set.id).flatMap((s) => s.itemIds));
  const current = set.itemIds.map((id) => items.get(id)).filter((i): i is Item => Boolean(i));
  const extra = available.filter((i) => !set.itemIds.includes(i.id) && !taken.has(i.id));
  return [...current, ...extra];
}

function SetRow({ set, canEdit, available, live, items, warnings }: {
  set: RetailSet;
  canEdit: boolean;
  available: Item[];
  live: RetailSet[];
  items: Map<string, Item>;
  warnings: string[];
}) {
  return (
    <li className="panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
      <div style={{ flex: "1 1 320px", display: "grid", gap: "0.4rem" }}>
        <div>
          <strong>{set.name}</strong> · {naira.format(set.setPriceNgn)}
          {set.archived && <span className="pill" style={{ marginLeft: "0.5rem" }}>off the shop</span>}
        </div>
        <p style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>
          {set.itemIds.map((id) => items.get(id)?.name ?? id).join(", ")}
        </p>
        {warnings.length > 0 && (
          <div role="alert" className="error">
            <strong>Check this set:</strong>
            <ul style={{ margin: "0.3rem 0 0", paddingLeft: "1.1rem" }}>
              {warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </div>
        )}
        <p className="admin-description">{set.description || <em>No description yet.</em>}</p>
        {canEdit && (
          <details className="admin-edit">
            <summary>Edit set<span className="visually-hidden"> {set.name}</span></summary>
            <form action={saveSet.bind(null, set.id)} className="admin-edit__form">
              <label className="field"><span>Set name</span><input className="field-input" name="name" required minLength={2} defaultValue={set.name} /></label>
              <label className="field">
                <span>Set price (₦)</span>
                <input className="field-input" name="setPriceNgn" type="number" min={100} step={100} required defaultValue={set.setPriceNgn} />
                <small className="field-hint">Orders already placed keep the price they were placed at.</small>
              </label>
              <label className="field">
                <span>Description</span>
                <textarea className="field-input" name="description" rows={3} maxLength={MAX_DESCRIPTION_LENGTH} defaultValue={set.description} />
              </label>
              <fieldset style={fieldsetStyle}>
                <legend style={{ fontWeight: 600, fontSize: "var(--text-sm)", padding: "0 0.3rem" }}>Pieces in this set (at least two)</legend>
                <small className="field-hint">Only pieces in stock can be added. Pieces in another live set aren&apos;t listed.</small>
                {choicesFor(set, available, live, items).map((item) => (
                  <label key={item.id} style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                    <input type="checkbox" name="itemId" value={item.id} defaultChecked={set.itemIds.includes(item.id)} />
                    {item.name}, {item.colour}, {item.size}
                    {item.status !== "available" && <span className="pill pill--attention">{item.status}: untick to take it out</span>}
                  </label>
                ))}
              </fieldset>
              <button className="btn" type="submit">Save set</button>
            </form>
          </details>
        )}
      </div>
      {canEdit && (
        set.archived ? (
          <form action={restoreRetailSet.bind(null, set.id)}>
            <button className="btn btn--ghost" type="submit">Put back on shop<span className="visually-hidden"> {set.name}</span></button>
          </form>
        ) : (
          <form action={archiveRetailSet.bind(null, set.id)}>
            <button className="btn btn--ghost" type="submit">Take off shop<span className="visually-hidden"> {set.name}</span></button>
          </form>
        )
      )}
    </li>
  );
}

export default async function SetsPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requirePermission("view_orders");
  const admin = await currentAdmin();
  const canEdit = Boolean(admin && can(admin, "manage_sets"));
  const { notice, error } = await searchParams;
  const allItems = await listItems();
  const items = new Map(allItems.map((i) => [i.id, i]));
  const available = allItems.filter((i) => i.status === "available");
  const live = await listSets();
  const archived = (await listSets(true)).filter((s) => s.archived);
  const warnings = new Map(await Promise.all([...live, ...archived].map(async (s) => [s.id, await setWarnings(s, items)] as const)));
  const taken = new Set(live.flatMap((s) => s.itemIds));
  const buildable = available.filter((i) => !taken.has(i.id));

  return (
    <section style={{ display: "grid", gap: "1.5rem" }}>
      <h1 style={{ fontSize: "var(--text-xl)" }}>Sets</h1>
      <p style={{ color: "var(--ink-soft)", maxWidth: "62ch" }}>A set is a fixed group of specific pieces at one price. Customers buy it as it is.</p>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.7rem" }}>
        {live.map((set) => <SetRow key={set.id} set={set} canEdit={canEdit} available={available} live={live} items={items} warnings={warnings.get(set.id) ?? []} />)}
        {live.length === 0 && <li className="panel" style={{ color: "var(--ink-soft)" }}>No live sets yet.</li>}
      </ul>

      {archived.length > 0 && (
        <section style={{ display: "grid", gap: "0.7rem" }} aria-labelledby="archived-sets">
          <h2 id="archived-sets" style={{ fontSize: "var(--text-lg)" }}>Off the shop</h2>
          <p style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>Sets taken off the shop, by you or because two or more of their pieces sold.</p>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.7rem" }}>
            {archived.map((set) => <SetRow key={set.id} set={set} canEdit={canEdit} available={available} live={live} items={items} warnings={warnings.get(set.id) ?? []} />)}
          </ul>
        </section>
      )}

      {canEdit && (
        <form action={createRetailSet} className="panel" style={{ display: "grid", gap: "0.9rem" }}>
          <h2 style={{ fontSize: "var(--text-lg)" }}>Build a set</h2>
          <label className="field"><span>Set name</span><input className="field-input" name="name" required /></label>
          <label className="field"><span>Set price (₦)</span><input className="field-input" name="setPriceNgn" type="number" min={100} step={100} required /></label>
          <label className="field">
            <span>Description</span>
            <textarea className="field-input" name="description" rows={3} maxLength={MAX_DESCRIPTION_LENGTH} aria-describedby="set-description-hint" />
            <small id="set-description-hint" className="field-hint">Shown on the set card and in the set window. Say why these pieces go together.</small>
          </label>
          <fieldset style={fieldsetStyle}>
            <legend style={{ fontWeight: 600, fontSize: "var(--text-sm)", padding: "0 0.3rem" }}>Pieces in this set (choose at least two)</legend>
            {buildable.length === 0 && <p style={{ color: "var(--ink-soft)" }}>No free pieces in stock to choose from.</p>}
            {buildable.map((item) => (
              <label key={item.id} style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                <input type="checkbox" name="itemId" value={item.id} />
                {item.name}, {item.colour}, {item.size}
              </label>
            ))}
          </fieldset>
          <button className="btn" type="submit">Publish set</button>
        </form>
      )}
    </section>
  );
}
