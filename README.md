# Task 3: Journey Planner in JavaScript

## Project Overview
The Journey Planner is a web application that helps users find suitable ferry journeys between two selected jetties. It uses the provided JSON data to identify available boats and display journey details.

## Features
- Select a departure and destination jetty.
- Search for available ferry journeys.
- Display departure and arrival times.
- Show the route and operating days.
- Handle unavailable journeys with appropriate messages.
- Responsive design for mobile devices.
- Keyboard-friendly navigation.

## Technologies Used
- HTML5
- CSS3
- JavaScript
- JSON

## How It Works
Users select their starting jetty, destination jetty, travel date, and departure time. The application checks the available ferry schedules and finds suitable journeys. The results display the departure time, arrival time, route, and other relevant journey information. If no suitable journey is available, an appropriate message is displayed.

## Responsive Design
The application is designed to work across different screen sizes, including mobile devices with a width of 360px.

## Project Structure
- `index.html` – Main application page
- `main.js` – Main application logic
- `calendar.js` – Calendar and date-related functionality
- `url-state.js` – URL state management
- `css/app.css` – Application styling
- `network.json` – Ferry network data

## How to Run
1. Clone or download this repository.
2. Open the project folder in VS Code.
3. Run `index.html` using Live Server.
4. Select the departure and destination jetties.
5. Click the **Show Boats** button to view available journeys.

## Conclusion
This project demonstrates the use of JavaScript for handling JSON data, filtering ferry schedules, managing user inputs, and dynamically displaying journey information. It also focuses on responsive design and accessibility to provide a user-friendly experience.
