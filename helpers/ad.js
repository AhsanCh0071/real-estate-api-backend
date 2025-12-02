import Ad from '../models/ad.js';

export const incrementViewsCount = async (adId) => {
    try{
        await Ad.findByIdAndUpdate(adId, { $inc: { views: 1 } });
    } catch (error) {
        console.log('Error incrementing views count:', error);
    }
}