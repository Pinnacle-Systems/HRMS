# Vehicle technical details: backend changes

## What is needed

The Add and Edit Vehicle form has five fields under **Technical Details**. The frontend sends and reads them. The vehicle APIs need to save and return them.

| JSON property | Column in `insurance_vehicles` | Type |
|---|---|---|
| `engineCapacity` | `engine_capacity` | `varchar(50)` |
| `seatingCapacity` | `seating_capacity` | `varchar(50)` |
| `vehicleWeight` | `vehicle_weight` | `varchar(50)` |
| `grossVehicleWeight` | `gross_vehicle_weight` | `varchar(50)` |
| `numberOfWheels` | `number_of_wheels` | `varchar(50)` |

The columns already exist. Do not create or alter them.

## Changes

1. **Entity:** add the five `String` properties, mapped to the columns above.
2. **Request DTO:** add the five properties.
3. **Response DTO:** add the five properties.
4. **Mapping (service or mapper):** copy them on create, on update, and into the response.

No new endpoint is needed.

| Endpoint | Change |
|---|---|
| `POST /api/insurance/vehicles` | Save the five values |
| `PUT /api/insurance/vehicles/{vehicleId}` | Update the five values |
| `GET /api/insurance/vehicles` | Return them for each vehicle |
| `GET /api/insurance/vehicles/{vehicleId}` | Return them |

## What the frontend sends

All five are strings, on both `POST` and `PUT`, alongside the existing vehicle properties. A field left empty is sent as `""`.

```json
{
  "engineCapacity": "1497",
  "seatingCapacity": "5",
  "vehicleWeight": "1150.5",
  "grossVehicleWeight": "1600",
  "numberOfWheels": "4"
}
```

In responses, `null` is fine for vehicles that have no value.

## How to check

1. Add a vehicle with all five values. The row in `insurance_vehicles` holds them.
2. Get that vehicle. The response has the same values.
3. Edit the values and save. The row is updated.
4. Clear a value and save. The old value is gone.
5. Open and save an older vehicle whose five columns are `null`. There is no error.
