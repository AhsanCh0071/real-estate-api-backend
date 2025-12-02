import mongoose from "mongoose";
import { Schema, ObjectId } from "mongoose";

const adSchema = new Schema({
    photos : [{}],
    price : {
        type : String,
        maxlength : 255,
        index : true
    },
    address : {
        type : String,
        maxlength : 255,
        index : true
    },
    propertyType : {
        type : String,
        default : "House",
        enum : ["House", "Apartment", "Condo", "Townhouse", "Land"]
    },
    bedrooms : Number,
    bathrooms : Number,
    landsize : Number,
    landsizetype : String,
    carpark : Number,
    location : {
        type : {
            type : String,
            enum : ["Point"],
            default : "Point"
        },
        coordinates : {
            type : [Number], 
            default : [32.6389436, 74.16486069999999],
        }
    },
    googleMap : {},
    title :{
        type : String,
        maxlength : 255,
    },
    slug : {
        type : String,
        unique : true,
        index : true,
        lowercase : true,
    },
    description : {},
    features : {},
    nearby : {},
    postedBy : {
        type : ObjectId,
        ref : "User"
    },
    published : {
        type : Boolean,
        default : true
    },
    action : {
        type : String,
        enum : ["Sell", "Rent"],
        default : "Sell"
    },
    views : {
        type : Number,
        default : 0
    },
    status : {
        type : String,
        enum : ["In Market", "Sold", "Rented", "Off Market", "Contact Agent", "Deposit Taken"],
        default : "In Market",
    },
    inspectionTimes : String,

},
 { timestamps : true }
);

adSchema.index({ location : "2dsphere" });
export default mongoose.model("Ad", adSchema);