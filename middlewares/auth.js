import jwt from 'jsonwebtoken';
import User from '../models/user.js';

export const requireSignIn = (req, res, next) => {
    try {
        const decoded = jwt.verify(req.headers.authorization, process.env.JWT_SECRET);
        req.user = decoded;
        next();

    }catch (error) {
        return res.status(401).send({
            error,
    });
        }

}

export const isAdmin = async (req, res, next) => {
    try{
        const user = await User.findById(req.user._id);
        if(!user.role.includes('Admin')){
            return res.status(403).send({
                error: "Admin resource. Access denied."
            });
        }

        next();
    }catch{
        return res.status(401).send({
            error,
        });
    }
}