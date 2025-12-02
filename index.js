import express from "express"
import cors from "cors"
import morgan from "morgan"
import mongoose from "mongoose";
import "dotenv/config"
import authRoutes from "./routes/auth.js";
import adRoutes from "./routes/ad.js";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";

const app = express();

// MIDDLE_WARES USING USE() METHOD

app.use(cors())
app.use(express.json())
app.use(morgan('dev'))
app.use(helmet())
app.use(compression())

// rate limiter
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again after 15 minutes',

});
app.use(limiter);


// connect to database 

mongoose.connect(process.env.DATABASE)
.then(()=>{console.log("DB Connected Successfully");
    // ROUTES MIDDLE WARE
    app.use('/api', authRoutes)
    app.use('/api', adRoutes)

    // GLOBAL ERROR HANDLER
    app.use(err, req, res, next=>{
        console.log(err.stack);
        res.status(500).send('Something broke!');
    }
    )
})
.catch((err)=>{console.log("DB connection error : ", err);})







app.listen(8000, ()=>{
    console.log("App is listening on Port 8000");
    
})