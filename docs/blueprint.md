# **App Name**: GeoClock

## Core Features:

- Login Authentication: Login screen with Labor ID and Password for user authentication.
- Dashboard Display: Dashboard displaying attendance status (clocked in/out), current geolocation, and time.
- Manual Clocking: "Clock In" and "Clock Out" buttons.
- Geofence Setup: Set geofence coordinates for the worksite via GPS. Limited to 1 worksite at a time.
- Automatic Clocking: Automatic clock-in/out when the worker enters or exits the defined geofence area.
- AI Location Assistant: Suggest to the user the top 3 most likely locations when the app first loads, to speed up manual entry and make it more accurate. An LLM tool analyzes the device's location history to determine likely work sites.
- Error Handling: Display of error messages for login failures or geofence detection issues.

## Style Guidelines:

- Primary color: Indigo (#4B0082) for a professional and reliable feel, while still modern.
- Background color: Light gray (#F0F0F0) for a clean and unobtrusive backdrop.
- Accent color: Teal (#008080) to highlight interactive elements and calls to action.
- Body and headline font: 'Inter' sans-serif font for a modern and readable experience. 
- Use simple, geometric icons to represent actions and states.
- A card-based layout is to be used, to focus the user on one action item at a time.