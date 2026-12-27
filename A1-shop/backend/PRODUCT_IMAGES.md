# Product image updater

Requires Node.js 18 or newer, an existing PostgreSQL database, and a Pexels API key. Obtain a key at https://www.pexels.com/api/ and add `PEXELS_API_KEY=your_key` to `backend/.env` alongside the existing `DATABASE_URL`. Do not commit or share the file. The database account needs permission to create a table and update products.

From PowerShell, starting in the project root:

```powershell
cd Nehashop-main/backend
npm install
npx prisma generate
npm run update-product-images
```

Restart the backend after deploying the changed server code, then build or deploy the frontend:

```powershell
cd ../frontend
npm install
npm run build
```

The script modifies only `image` and `updatedAt` on products numbered 9–308. It creates a separate `ProductImageAttribution` table to retain the source and photographer, and uses it to display credits on product pages. It checks existing image URLs across the entire catalog for previously used Pexels IDs and URLs. Existing Pexels images in the target range are left untouched. Run the same command again to resume; failed and skipped items can be retried. A JSON report is written to `backend/product-image-report.json` and overwritten on each run. It contains updated, already assigned, skipped, and failed products and final unique counts. Missing numeric IDs are not created.

The current Product schema has no color-variant field; colors are inferred from the name and description. Search keywords remove the stored brand. Matching uses Pexels photo descriptions, which can be incomplete or inaccurate: a match is not proof that an image shows the exact product, color, model, or condition. Stock photos may be unsuitable for real listings; review each result and use supplier-provided photos for exact product representation. The updater skips results whose metadata does not mention the product type and specified color. Consequently, it may update fewer than 300 products. It also cannot add photographer credits for Pexels images that were assigned outside this script.

The API may rate-limit requests; on a long rate limit or authorization error the script stops and reports the remaining products for a later run. Check the Pexels API terms and license at https://www.pexels.com/api/documentation/ and https://www.pexels.com/license/ before use. If your deployment applies a Content-Security-Policy, allow `https://images.pexels.com` in `img-src`.
