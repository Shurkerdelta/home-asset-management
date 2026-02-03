# Home Asset Management

A modern web application to track and manage all your household assets. Keep track of appliances, electronics, furniture, tools, and more with detailed information including purchase dates, prices, warranty information, and locations.

## Features

- ✅ Add, edit, and delete assets
- ✅ Organize assets by category (Appliances, Electronics, Furniture, Tools, Vehicles, Jewelry, Art & Collectibles, Other)
- ✅ Track purchase dates and prices
- ✅ Monitor warranty expiry dates with automatic warnings
- ✅ Store serial numbers and locations
- ✅ Add custom notes for each asset
- ✅ Search and filter assets by name, category, or location
- ✅ Beautiful, modern, responsive UI
- ✅ Server-side data storage

## Installation

1. Navigate to the project directory:
   ```bash
   cd home-asset-management
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the server:
   ```bash
   npm start
   ```

4. Open your browser and navigate to:
   ```
   http://localhost:3001
   ```

## Usage

### Adding an Asset

1. Fill in the "Add New Asset" form
2. Required fields: Asset Name and Category
3. Optional fields: Location, Serial Number, Purchase Date, Purchase Price, Warranty Expiry Date, Notes
4. Click "Add Asset"

### Editing an Asset

1. Click the "Edit" button on any asset card
2. Modify the information in the modal
3. Click "Save Changes"

### Deleting an Asset

1. Click the "Delete" button on any asset card
2. Confirm the deletion

### Searching and Filtering

- Use the search box to find assets by name, category, location, or serial number
- Use the category dropdown to filter by specific category
- Click "Clear" to reset all filters

### Warranty Warnings

Assets with warranties expiring within 30 days will show a warning. Expired warranties are highlighted in red.

## Project Structure

```
home-asset-management/
├── server.js          # Express server with API endpoints
├── index.html         # Main HTML file
├── styles.css         # Styling
├── script.js          # Frontend JavaScript
├── data.json          # Data storage (auto-created)
├── package.json       # Node.js dependencies
└── README.md          # This file
```

## API Endpoints

- `GET /api/assets` - Get all assets
- `GET /api/assets/:id` - Get single asset
- `POST /api/assets` - Create new asset
- `PUT /api/assets/:id` - Update asset
- `DELETE /api/assets/:id` - Delete asset

## Technologies Used

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Node.js, Express.js
- **Storage**: JSON file-based storage

## License

ISC
