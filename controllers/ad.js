import { uploadImageToS3 , deleteImageFromS3} from "../helpers/upload.js";
import { geocodeAddress } from "../helpers/google.js";
import { sendContactEmailToAgent } from "../helpers/email.js";
import { incrementViewsCount } from "../helpers/ad.js";
import Ad from "../models/ad.js";
import { nanoid } from "nanoid/non-secure";
import User from "../models/user.js";
import slugify from "slugify";

export const uploadImage = async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.json({ error: 'Image is required' });
        }
        const files = Array.isArray(req.files) ? req.files : [req.files];
        const results = await uploadImageToS3(files, req.user._id);
        // console.log("results : ", results);
        res.json(results);
    } catch (err) {
        console.log(err);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const removeImage = async (req, res) => {
    try{
        const { Key, uploadedBy } = req.body;
        if (req.user._id !== uploadedBy){
            return res.status(401).json({ error: 'Unauthorized user' });
        }
        try{
            await deleteImageFromS3(Key);
            return res.json({ success: true });
        }catch(err){
            console.log(err);
            return res.json({ error: 'Failed to delete image from S3' });
        }
    }catch (error){
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
};

export const createAd = async (req, res) => {
    try {
        const {photos,description,address,  propertyType, price, landsize, landsizetype, action, } = req.body;

        const isRequired = (v) =>{
            res.json({ error: `${v} is required` });
        }

        if(!photos || photos.length === 0) return isRequired("Photos");
        if(!description) return isRequired("Description of at least 20 characters");
        if(!address.trim()) return isRequired("Address");
        if(!propertyType) return isRequired("Property Type");
        if(!price) return isRequired("Price");
        if(!action) return isRequired("Action");

        if(propertyType === "Land"){
            if(!landsize) return isRequired("Landsize");
            if(!landsizetype) return isRequired("Landsize Type");
        }

        const { location, googleMap } = await geocodeAddress(address);
        try {
            const ad =  new Ad({
                ...req.body,
                slug : slugify(`${propertyType}-for-${action}-address-${address}-price-${price}-${nanoid(6)}`),
                postedBy : req.user._id,
                location : {
                    type : "Point",
                    coordinates : [
                        location.coordinates[0],
                        location.coordinates[1]
                    ]
                },
                googleMap,
            });
            await ad.save();
            const user = await User.findByIdAndUpdate(req.user._id, {
                $addToSet: { role : "Seller" }
            });

            user.password= undefined;

            res.json({ad, user });

        } catch (error) {
            console.log("Geocode error: ", error);
            res.json({ error: 'Failed to geocode address' });
        }
    } catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const read = async (req, res) => {
    try {
        const { slug } = req.params;
        const ad = await Ad.findOne({ slug}).select("-googleMap").populate('postedBy', 'name usename email phone company logo');

        if (!ad) {
            return res.status(404).json({ error: 'Ad not found' });
        }
        const related = await Ad.aggregate([
            {
                $geoNear : {
                    near : {
                        type : "Point",
                        coordinates : ad.location.coordinates
                    },
                    distanceField : "dist.calculated",
                    maxDistance : 50000, // 50 km
                    spherical : true,
                }
            },
            {
                $match : {
                    _id : { $ne : ad._id },
                    propertyType : ad.propertyType,
                    action : ad.action,
                }
            },
            {
                $limit : 3
            },
            {
                $project : {
                    googleMap : 0,
                }
            }
            
        ]);

        const relatedWithPopulatedPostedBy = await Ad.populate(related,{
            path : 'postedBy',
            select : 'name usename email phone company logo',
        });

        //increment ad views with each read
        incrementViewsCount(ad._id);


        res.json({ ad, related: relatedWithPopulatedPostedBy });

    }catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const adsForSell = async (req, res) => {
    try{
        const page = req.params.page || 1;
        const psgeSize = 2;
        const skip = (page - 1) * psgeSize;
        const totalAds = await Ad.countDocuments({ action: 'Sell' });
        const ads = await Ad.find({ action: 'Sell' })
        .populate('postedBy', 'name usename email phone company logo')
        .select("-googleMap")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(psgeSize);

        res.json({ ads, page, totalPages: Math.ceil(totalAds / psgeSize) });
    }catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
};

export const adsForRent = async (req, res) => {
    try{
        const page = req.params.page || 1;
        const psgeSize = 2;
        const skip = (page - 1) * psgeSize;
        const totalAds = await Ad.countDocuments({ action: 'Rent' });
        const ads = await Ad.find({ action: 'Rent' })
        .populate('postedBy', 'name usename email phone company logo')
        .select("-googleMap")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(psgeSize);

        res.json({ ads, page, totalPages: Math.ceil(totalAds / psgeSize) });
    }catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
};

export const updateAd = async (req, res) => {
    try {

        const { slug } = req.params;

        const {photos,description,address, propertyType, price, landsize, landsizetype, action, } = req.body;

        const isRequired = (v) =>{
            res.json({ error: `${v} is required` });
        }

        if(!photos || photos.length === 0) return isRequired("Photos");
        if(!description) return isRequired("Description of at least 20 characters");
        if(!address.trim()) return isRequired("Address");
        if(!propertyType) return isRequired("Property Type");
        if(!price) return isRequired("Price");
        if(!action) return isRequired("Action");

        if(propertyType === "Land"){
            if(!landsize) return isRequired("Landsize");
            if(!landsizetype) return isRequired("Landsize Type");
        }

        const ad = await Ad.findOne({ slug }).populate('postedBy', '_id');
        if (!ad) {
            return res.status(404).json({ error: 'Ad not found' });
        }
        if (ad.postedBy._id.toString() !== req.user._id.toString()) {
            return res.status(401).json({ error: 'Unauthorized user' });
        }

        const { location, googleMap } = await geocodeAddress(address);
        try {
            
            const updatedAd = await Ad.findOneAndUpdate(
                { slug },{
                    ...req.body,
                    slug : slugify(`${propertyType}-for-${action}-address-${address}-price-${price}-${nanoid(6)}`),
                    location : {
                        type : "Point",
                        coordinates : [location.coordinates[0], location.coordinates[1]]
                    },
                    googleMap,
                },
                { new: true
                }
            );
            res.json(updatedAd);

        } catch (error) {
            console.log("Geocode error: ", error);
            res.json({ error: 'Failed to geocode address' });
        }
    } catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const deleteAd = async (req, res) => {
    try {
        const { slug } = req.params;
        const ad = await Ad.findOne({ slug }).populate('postedBy', '_id');
        if (!ad) {
            return res.status(404).json({ error: 'Ad not found' });
        }
        if (ad.postedBy._id.toString() !== req.user._id.toString()) {
            return res.status(401).json({ error: 'Unauthorized user' });
        }

        await Ad.deleteOne({ slug });
        res.json({ message: 'Ad deleted successfully' });
       
    }catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const userAds = async (req, res) => {
    try{
        const page = req.params.page ? req.params.page: 1;
        const psgeSize = 2;
        const skip = (page - 1) * psgeSize;
        const totalAds = await Ad.countDocuments({ postedBy : req.user._id });

        const ads = await Ad.find({ postedBy : req.user._id })
        .select("-googleMap")
        .populate('postedBy', 'name usename email phone company logo')
        .skip(skip)
        .limit(psgeSize)
        .sort({ createdAt: -1 });

        res.json({ ads, page, totalPages: Math.ceil(totalAds / psgeSize) });
    }catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const updateAdStatus = async (req, res) => {
    try{
        const { slug } = req.params;
        const { status } = req.body;
        const ad = await Ad.findOne({slug});
        if(!ad){
            return res.status(404).json({ error: 'Ad not found' });
        }

        if(ad.postedBy.toString() !== req.user._id.toString()){
            return res.status(401).json({ error: 'Unauthorized user' });
        }
        ad.status = status;
        await ad.save();
        res.json({ok : true});
    } catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const contactAgent = async (req, res) => {
    try{
        const {adId, message} = req.body;
        const ad = await Ad.findById(adId).populate('postedBy');
        if(!ad){
            return res.status(404).json({ error: 'Ad not found' });
        }

        // adding ad to user's enquired properties
        const user = await User.findByIdAndUpdate(req.user._id, {
            $addToSet: { enquiredProperties : adId }
        });

        //send agent an email
        await sendContactEmailToAgent(ad, user, message);
        res.json({ ok: true });
    } catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const enquiredAds = async (req, res) => {
    try{
        const page = req.params.page ? parseInt(req.params.page) : 1;
        const psgeSize = 2;
        const skip = (page - 1) * psgeSize;
        const user = await User.findById(req.user._id);

        const totalAds = await Ad.countDocuments({ _id : { $in : user.enquiredProperties } }); 
        const ads = await Ad.find({ _id : { $in : user.enquiredProperties } })
        .select("-googleMap")
        .populate('postedBy', 'name usename email phone company logo')
        .skip(skip)
        .limit(psgeSize)
        .sort({ createdAt: -1 });

        res.json({ ads, page, totalPages: Math.ceil(totalAds / psgeSize) });
    } catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const toggleWishlist = async (req, res) => {
    try{
        const { adId } = req.params;
        const userId = req.user._id;
        const user = await User.findById(userId);

        // check if ad is already in wishlist
        const isInWishlist = user.wishlist.includes(adId);

        // toggle wishlist
        const update = isInWishlist ? { $pull: { wishlist: adId } } : { $addToSet: { wishlist: adId } };
        const updatedUser = await User.findByIdAndUpdate(userId, update, { new: true });
        updatedUser.password = undefined;
        res.json({
            ok : true,
            message: isInWishlist ? 'Ad removed from wishlist' : 'Ad added to wishlist',
            wishlist: updatedUser.wishlist, 

         }); 
    }catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const wishlist = async (req, res) => {
    try{
        const page = req.params.page ? parseInt(req.params.page) : 1;
        const psgeSize = 2;
        const skip = (page - 1) * psgeSize;
        const user = await User.findById(req.user._id);
        const totalAds = await Ad.countDocuments({ _id : { $in : user.wishlist } });
        const ads = await Ad.find({ _id : { $in : user.wishlist } })
        .select("-googleMap")
        .populate('postedBy', 'name usename email phone company logo')
        .skip(skip)
        .limit(psgeSize)
        .sort({ createdAt: -1 });
        res.json({ ads, page, totalPages: Math.ceil(totalAds / psgeSize) });
    }catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const searchAds = async (req, res) => {
    try{
        const { address, propertyType, page=1, action , bedrooms, bathrooms, price, } = req.body;
        const pageSize = 2;
        // const skip = (page - 1) * psgeSize;
        if (!address){
            return res.json({ error: 'Address is required for search' });
        }

        // geocode address to get coordinates
        let geo = await geocodeAddress(address);

       if (!geo || !geo.location || !geo.location.coordinates) {
                return res.json({
                error: "Invalid address. No coordinates found."
            });
        }

        // check if it is numeric value 
        const isNumeric = (value) => {
            return !isNaN(value) && !isNaN(parseFloat(value));
        }

        // query object construction for every search parameter

        let query = {
            location : {
                $geoWithin : {
                    $centerSphere : [

                        [
                            geo.location.coordinates[0],
                            geo.location.coordinates[1]
                        ],    
                        50 / 3963.2 // 50 miles radius
                    ]
                }
            }
        }

        if(action){
            query.action = action;
        }
        if(propertyType && propertyType !== "All"){
            query.propertyType = propertyType;
        }
        if(bedrooms && bedrooms !== "All"){
            query.bedrooms = parseInt(bedrooms);
        }
        if(bathrooms && bathrooms !== "All"){
            query.bathrooms = parseInt(bathrooms);
        }

        // add price range to query
        if (isNumeric(price)) {
            const numericPrice = parseFloat(price);
            const minPrice = numericPrice * 0.8;
            const maxPrice = numericPrice * 1.2;
            query.price = {
                $regex : new RegExp(`^(${minPrice.toFixed(2)}|${maxPrice.toFixed(2)})`)
            }
        }

        const ads = await Ad.find(query)
        .limit(pageSize)
        .skip((page - 1) * pageSize)
        .select("-googleMap")
        .sort({ createdAt: -1 })

        const totalAds = await Ad.countDocuments(query);

        res.json({ ads, page, totalPages: Math.ceil(totalAds / pageSize) });

    } catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

// Admin Functions
export const togglePublished = async (req, res) => {
    try{
        const { adId } = req.params;
        const ad = await Ad.findById(adId);
        if(!ad){
            return res.status(404).json({ error: 'Ad not found' });
        }

        const updatedAd = await Ad.findByIdAndUpdate(adId, {
            published : ad.published ? false : true
        }, { new: true });
        res.json({
            ok : true,
            message: ad.published ? 'Ad is unpublished' : 'Ad is published',
            ad: updatedAd,
         });
        
    } catch (error) {
        console.log(error);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}