# Machine list API: five fields missing

## Problem

In Insurance → Machine Master, these columns show `—` for machine `MAC-0001` (Machine Number `ADG4S5`),
although the values are saved:

| Column          | Property         | Saved value shown in Edit Machine |
|-----------------|------------------|-----------------------------------|
| Manufacturer    | `manufacturer`   | Ace Micromatic                    |
| Model Number    | `modelNumber`    | S56DGS5D46                        |
| Serial Number   | `serialNumber`   | SD5G                              |
| Purchase Date   | `purchaseDate`   | 2026-12-31                        |
| Insurable Value | `insurableValue` | 25000.00                          |

The Edit Machine form is filled from `GET /api/org/machines/{machineId}`, so saving and reading one
machine work. The table is filled from `GET /api/org/machines`.

The likely cause is that the list response leaves these properties out, or names or nests them
differently. This has not been confirmed against a captured response.

## Change needed

Each row of `GET /api/org/machines` should carry these properties, with the same names and format as
`GET /api/org/machines/{machineId}`:

```json
{
  "machineId": "MAC-0001",
  "manufacturer": "Ace Micromatic",
  "modelNumber": "S56DGS5D46",
  "serialNumber": "SD5G",
  "purchaseDate": "2026-12-31",
  "insurableValue": "25000.00"
}
```

The example shows only the affected properties. Keep the ones the list already returns.

Check the class or query that builds the list rows. No database change should be needed, because the
single-machine API already returns the values.

## Also affected until this is fixed

The same list supplies search (model and serial number), the Manufacturer and Purchase Date filters,
Export and the duplicate Serial Number check. Export uses every form field, so the list should ideally
return everything the single-machine API returns.
