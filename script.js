class VehicleTracker {
    constructor() {
        this.map = null;
        this.vehicleMarker = null;
        this.routePolyline = null;
        this.locationData = [];
        this.currentIndex = 0;
        this.isPlaying = false;
        this.intervalId = null;
        this.updateInterval = 1000; // Update every second
        
        this.initializeMap();
        this.loadLocationData();
        this.setupEventListeners();
    }

    initializeMap() {
        // Initialize map centered on a default location (Nashik, Maharashtra)
        this.map = L.map('map').setView([19.9975, 73.7898], 13);

        // Add OpenStreetMap tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(this.map);

        // Initialize empty polyline for the route
        this.routePolyline = L.polyline([], { color: 'blue', weight: 4 }).addTo(this.map);
    }

    async loadLocationData() {
        try {
            const response = await fetch('dummy-route.json');
            this.locationData = await response.json();
            console.log('Loaded location data:', this.locationData);
            
            if (this.locationData.length > 0) {
                this.initializeVehicle();
                this.updateInfoPanel();
            }
        } catch (error) {
            console.error('Error loading location data:', error);
            // Fallback to generated data if file loading fails
            this.generateDummyData();
        }
    }

    generateDummyData() {
        // Generate a circular route around Nashik
        const centerLat = 19.9975;
        const centerLng = 73.7898;
        const radius = 0.01; // Approximately 1km
        const points = 50;
        
        this.locationData = [];
        
        for (let i = 0; i < points; i++) {
            const angle = (i / points) * 2 * Math.PI;
            const lat = centerLat + radius * Math.cos(angle);
            const lng = centerLng + radius * Math.sin(angle);
            
            this.locationData.push({
                latitude: lat,
                longitude: lng,
                timestamp: new Date(Date.now() + i * 5000).toISOString()
            });
        }
        
        this.initializeVehicle();
        this.updateInfoPanel();
    }

    initializeVehicle() {
        if (this.locationData.length === 0) return;

        const firstLocation = this.locationData[0];
        const latLng = [firstLocation.latitude, firstLocation.longitude];
        
        // Create vehicle marker with custom icon
        const vehicleIcon = L.divIcon({
            html: '🚗',
            iconSize: [30, 30],
            className: 'vehicle-marker'
        });
        
        this.vehicleMarker = L.marker(latLng, { icon: vehicleIcon }).addTo(this.map);
        
        // Center map on initial position
        this.map.setView(latLng, 13);
    }

    setupEventListeners() {
        document.getElementById('playPauseBtn').addEventListener('click', () => this.togglePlayPause());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetSimulation());
    }

    togglePlayPause() {
        if (this.isPlaying) {
            this.pauseSimulation();
        } else {
            this.playSimulation();
        }
    }

    playSimulation() {
        if (this.currentIndex >= this.locationData.length - 1) {
            this.resetSimulation();
        }
        
        this.isPlaying = true;
        document.getElementById('playPauseBtn').textContent = 'Pause';
        document.getElementById('status').textContent = 'Playing';
        document.getElementById('status').style.color = '#27ae60';
        
        this.intervalId = setInterval(() => {
            this.updateVehiclePosition();
        }, this.updateInterval);
    }

    pauseSimulation() {
        this.isPlaying = false;
        document.getElementById('playPauseBtn').textContent = 'Play';
        document.getElementById('status').textContent = 'Paused';
        document.getElementById('status').style.color = '#e74c3c';
        
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    updateVehiclePosition() {
        if (this.currentIndex >= this.locationData.length) {
            this.pauseSimulation();
            document.getElementById('status').textContent = 'Completed';
            return;
        }

        const currentLocation = this.locationData[this.currentIndex];
        const latLng = [currentLocation.latitude, currentLocation.longitude];
        
        // Update vehicle marker position with smooth animation
        this.vehicleMarker.setLatLng(latLng);
        
        // Add current position to route polyline
        const currentPolyline = this.routePolyline.getLatLngs();
        currentPolyline.push(latLng);
        this.routePolyline.setLatLngs(currentPolyline);
        
        // Update info panel
        this.updateInfoPanel();
        
        // Auto-pan map to follow vehicle
        this.map.panTo(latLng);
        
        this.currentIndex++;
    }

    updateInfoPanel() {
        if (this.currentIndex < this.locationData.length) {
            const currentLocation = this.locationData[this.currentIndex];
            
            // Update position
            document.getElementById('currentPosition').textContent = 
                `${currentLocation.latitude.toFixed(6)}, ${currentLocation.longitude.toFixed(6)}`;
            
            // Update timestamp
            if (currentLocation.timestamp) {
                const date = new Date(currentLocation.timestamp);
                document.getElementById('timestamp').textContent = date.toLocaleString();
            }
            
            // Calculate and update speed
            if (this.currentIndex > 0 && currentLocation.timestamp) {
                const prevLocation = this.locationData[this.currentIndex - 1];
                const prevTime = new Date(prevLocation.timestamp).getTime();
                const currentTime = new Date(currentLocation.timestamp).getTime();
                
                if (prevTime && currentTime) {
                    const timeDiff = (currentTime - prevTime) / 1000; // in seconds
                    const distance = this.calculateDistance(
                        prevLocation.latitude, prevLocation.longitude,
                        currentLocation.latitude, currentLocation.longitude
                    );
                    const speed = timeDiff > 0 ? (distance / timeDiff * 3.6).toFixed(1) : '0.0'; // km/h
                    document.getElementById('speed').textContent = `${speed} km/h`;
                }
            }
        }
    }

    calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Earth's radius in km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = 
            Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
            Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c; // Distance in km
    }

    resetSimulation() {
        this.pauseSimulation();
        this.currentIndex = 0;
        
        // Reset vehicle to start position
        if (this.locationData.length > 0) {
            const firstLocation = this.locationData[0];
            const latLng = [firstLocation.latitude, firstLocation.longitude];
            this.vehicleMarker.setLatLng(latLng);
            
            // Clear route polyline
            this.routePolyline.setLatLngs([]);
            
            // Reset map view
            this.map.setView(latLng, 13);
            
            // Reset info panel
            this.updateInfoPanel();
        }
        
        document.getElementById('status').textContent = 'Ready';
        document.getElementById('status').style.color = '#3498db';
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new VehicleTracker();
});