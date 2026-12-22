Migrations run in the order of their file names. `unc generate module` adds one for every new module.

For later changes, add a file such as `20270115120000-add-price-to-products.ts` that exports `up` and `down`, then run `npm run db:migrate`.
