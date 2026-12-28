# Vehicle image upload fails: backend fix needed

## Problem

`POST /api/insurance/vehicles/{vehicleId}/image` returns `INTERNAL_ERROR` ("An unexpected error occurred").
Seen on 2026-12-28 at 16:02:24 (server time). The vehicle itself saves; `vehicle_image_url` stays empty.

The frontend request has been checked: `multipart/form-data`, one part named `file`, with the file name and image type.

## Start with the server log

Find the exception logged at that time. Likely causes, none confirmed:

| Exception or symptom | Cause |
|---|---|
| No handler / no resource found | The endpoint does not exist |
| Cannot convert `VEH-0005` to UUID | The path value is the readable `vehicle_id`, not the row's `id` |
| Maximum upload size exceeded | Upload limit below 5 MB (Spring's default is 1 MB) |
| Access denied / no such directory | Storage folder or storage settings |
| Value too long for `varchar(500)` | The stored address is too long, for example base64 data |

## What the endpoint must do

`POST /api/insurance/vehicles/{vehicleId}/image`

1. Find the `insurance_vehicles` row by `vehicle_id` (for example `VEH-0005`), within the caller's company. Return 404 if there is none.
2. Accept the multipart part `file`: PNG or JPEG, 5 MB at most. Return 400 with a clear `message` otherwise.
3. Store it with the same storage service as company logos (`/org/company/{id}/logo`) or employee photos (`/employees/{id}/photo`).
4. Save its address in that row's `vehicle_image_url`.
5. Reply only after both steps succeed:

```json
{ "success": true, "data": { "imageUrl": "<address of the stored image>" } }
```

The address must load in an `<img>` tag without a login token.

## Also needed on the existing vehicle APIs

- `GET` list and get-by-ID return `vehicle_image_url` (as `vehicleImageUrl` or `vehicle_image_url`).
- `POST` and `PUT` save `vehicle_image_url` / `vehicleImageUrl` and `country` (a country UUID). A `PUT` without the image properties must keep the stored value; an empty string means the image was removed.
