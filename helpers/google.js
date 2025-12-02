import NodeGeoCoder from 'node-geocoder';
const geocoder = NodeGeoCoder({
  provider: 'google',
  apiKey: process.env.GOOGLE_MAPS_API_KEY,
  formatter: null
});

export const geocodeAddress = async (address) => {
    try{
        const geo = await geocoder.geocode(address);
        if(!geo || !geo[0].longitude || !geo[0].latitude){
            res.json({ error: 'Geocoding failed. Please enter a valid address.' });
        }

        return {
            location : {
            type: 'Point',
            coordinates: [geo[0].longitude, geo[0].latitude],
        },
        googleMap : geo,
    };
    }catch(err){
        console.log(err);
        res.json({ error: 'Geocoding failed. Please enter a valid address.' });
    }
}