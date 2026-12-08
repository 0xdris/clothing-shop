import { requirePermission, currentAdmin } from "../session.ts";
import { listBundles } from "../../../lib/bundleStore.ts";
import { can } from "../../../lib/permissions.ts";
import { saveBundle, setBundleStock, setBundleArchivedAction } from "./actions.ts";
import { MAX_DESCRIPTION_LENGTH } from "../../../lib/validation.ts";

export const dynamic = "force-dynamic";
const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

export default async function BundlesPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requirePermission("view_orders");
  const admin = await currentAdmin();
  const canEdit = Boolean(admin && can(admin, "manage_bundles"));
  const { notice, error } = await searchParams;

  return (
    <section style={{ display: "grid", gap: "1.5rem" }}>
      <h1 className="admin-title">Wholesale bundles</h1>
      <p style={{ color: "var(--ink-soft)", maxWidth: "62ch" }}>
        Generic bundles for approved wholesalers. You pick the actual pieces for each order by hand.
      </p>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Bundle</th>
            <th scope="col">Pieces</th>
            <th scope="col">Price</th>
            <th scope="col">Stock</th>
            {canEdit && <th scope="col"><span className="visually-hidden">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {(await listBundles(true)).map((b) => (
            <tr key={b.id}>
              <td>
                {b.name}
                {b.archived && <span className="pill" style={{ marginLeft: "0.5rem" }}>archived</span>}
              </td>
              <td>{b.pieces}</td>
              <td style={{ fontVariantNumeric: "tabular-nums" }}>{naira.format(b.pricePerBundleNgn)}</td>
              <td><span className={`pill ${b.inStock ? "pill--done" : "pill--attention"}`}>{b.inStock ? "In stock" : "Out of stock"}</span></td>
              {canEdit && (
                <td>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <form action={setBundleStock.bind(null, b.id, !b.inStock)}>
                      <button className="btn btn--ghost" type="submit">{b.inStock ? "Mark out of stock" : "Mark in stock"}<span className="visually-hidden"> {b.name}</span></button>
                    </form>
                    <form action={setBundleArchivedAction.bind(null, b.id, !b.archived)}>
                      <button className="btn btn--ghost" type="submit">{b.archived ? "Bring back" : "Archive"}<span className="visually-hidden"> {b.name}</span></button>
                    </form>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      <section style={{ display: "grid", gap: "0.7rem" }} aria-labelledby="bundle-details">
        <h2 id="bundle-details" style={{ fontSize: "var(--text-lg)" }}>Details</h2>
        <p style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>
          Wholesalers see the description under each bundle when they order. Archived bundles are hidden from them. Orders already placed keep their totals.
        </p>
        {(await listBundles(true)).map((b) => (
          <div key={b.id} className="panel" style={{ display: "grid", gap: "0.4rem" }}>
            <strong>{b.name}{b.archived && <span className="pill" style={{ marginLeft: "0.5rem" }}>archived</span>}</strong>
            <p className="admin-description">{b.description || <em>No description yet.</em>}</p>
            {canEdit && (
              <details className="admin-edit">
                <summary>Edit bundle<span className="visually-hidden"> {b.name}</span></summary>
                <form action={saveBundle} className="admin-edit__form">
                  <input type="hidden" name="id" value={b.id} />
                  <label className="field"><span>Name</span><input className="field-input" name="name" required defaultValue={b.name} /></label>
                  <label className="field"><span>Pieces in one bundle</span><input className="field-input" name="pieces" type="number" min={1} required defaultValue={b.pieces} /></label>
                  <label className="field"><span>Price per bundle (₦)</span><input className="field-input" name="pricePerBundleNgn" type="number" min={100} step={100} required defaultValue={b.pricePerBundleNgn} /></label>
                  <label className="checkbox-field">
                    <input type="checkbox" name="inStock" defaultChecked={b.inStock} />
                    <span>In stock</span>
                  </label>
                  <label className="field">
                    <span>Description</span>
                    <textarea className="field-input" name="description" rows={3} maxLength={MAX_DESCRIPTION_LENGTH} defaultValue={b.description} />
                  </label>
                  <button className="btn" type="submit">Save bundle</button>
                </form>
              </details>
            )}
          </div>
        ))}
      </section>

      {canEdit && (
        <form action={saveBundle} className="panel" style={{ display: "grid", gap: "0.9rem", maxWidth: "520px" }}>
          <h2 style={{ fontSize: "var(--text-lg)" }}>Add a bundle</h2>
          <label className="field"><span>Name</span><input className="field-input" name="name" required /></label>
          <label className="field"><span>Pieces in one bundle</span><input className="field-input" name="pieces" type="number" min={1} required /></label>
          <label className="field"><span>Price per bundle (₦)</span><input className="field-input" name="pricePerBundleNgn" type="number" min={100} step={100} required /></label>
          <label className="field">
            <span>Description</span>
            <textarea className="field-input" name="description" rows={3} maxLength={MAX_DESCRIPTION_LENGTH} />
          </label>
          <button className="btn" type="submit">Add bundle</button>
        </form>
      )}
    </section>
  );
}
