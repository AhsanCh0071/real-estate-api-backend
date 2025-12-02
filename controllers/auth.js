import {sendWelcomeEmail, sendPasswordResetEmail} from '../helpers/email.js';
import validator from 'email-validator'
import User from '../models/user.js';
import {hashPassword, comparePassword} from '../helpers/auth.js';
import { nanoid } from 'nanoid';
import jwt from 'jsonwebtoken';


export const api = (req,res)=>{
    res.send(`The time now is: ${new Date().toLocaleTimeString()}`)
}

export const login =async (req,res)=>{

    const {email, password} = req.body;

    if (!validator.validate(email)) {
        return res.json({error : 'Valid email is required'})
    }
    if (!email.trim()){
        return res.json({error : 'Email is required'})
    }
    if (!password.trim()){
        return res.json({error : 'Password is required'})
    }
    if (password.length < 6){
        return res.json({error : 'Password must be at least 6 characters long'})
    }


    try {
        const user = await User.findOne({email});
        if (!user){
            try {
                await sendWelcomeEmail(email);
                const createdUser = await User.create({email,  password : await hashPassword(password), username : nanoid(6)});

                const token = jwt.sign({ _id : createdUser._id }, process.env.JWT_SECRET, {expiresIn : '7d'})

                createdUser.password = undefined;
                return res.json({user : createdUser, token});

            
            } catch (err) {
                console.log(err);
                return res.json({error : 'Could not send email. Try again later.'});
            }
        }
        else{
            const match = await comparePassword(password, user.password);
            if (!match){
                return res.json({error : 'Wrong password'})
            }else{
                const token = jwt.sign({ _id : user._id }, process.env.JWT_SECRET, {expiresIn : '7d'});
                user.password = undefined;
                return res.json({user, token});
            }
        }
        } catch (err) {
        console.log(err);
        return res.json({error : 'Something went wrong. Try again later.'});
    } 

};

export const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        let user = await User.findOne({ email });
        if (!user) {
            return res.json({ error: 'No user found with that email' });
        }
        else{
            const password = nanoid(6);
            user.password = await hashPassword(password);
            await user.save();

            //send email
            try{
                await sendPasswordResetEmail(email, password);
                return res.json({
                    message : 'New password sent to your email. Please check your inbox.'
                })
            }catch(err){
                console.log(err);
                return res.json({error : 'Could not send email. Try again later.'});
            }
        }
    } catch (err) {
        console.log(err);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}


export const currentUser = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        user.password = undefined;
        return res.json({user});
    }catch (err) {
        console.log(err);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const updatePassword = async (req, res) => {
    try{
        let { password } = req.body;
        password = password?  password.trim() : '';
        if (!password){
            return res.json({error : 'Password is required'})
        }
        if (password.length < 6){
            return res.json({error : 'Password must be at least 6 characters long'})
        }
        const user = await User.findById(req.user._id);

        const hashedPassword = await hashPassword(password);
        user.password = hashedPassword;
        await user.save();
        return res.json({ 
            message : 'Password updated successfully.'
         });
    }catch (err){
        console.log(err);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}

export const updateUsername = async (req, res) => {
    try{
        let { username } = req.body;
        username = username?  username.trim() : ''; 
        if (!username){
            return res.json({error : 'Username is required'})
        }
        const trimmedUsername = username.trim();

        const existingUsername = await User.findOne({ username: trimmedUsername });
        if (existingUsername) {
            return res.json({error : 'Username is already Taken. Try another one.'});
        }

        const updatedUser = await User.findByIdAndUpdate(req.user._id, { username: trimmedUsername }, { new: true });
        updatedUser.password = undefined;
        return res.json(updatedUser);
    }catch (err){
        console.log(err);
        return res.json({error : 'Username is already Taken. Try another one.'});
    }
}

export const updateProfile = async (req, res) => {
    try{
        const { name, about, phone, company, address, photo, logo } = req.body;
        const updateFields = {};

        if (name) updateFields.name = name.trim();
        if (about) updateFields.about = about.trim();
        if (phone) updateFields.phone = phone.trim();
        if (company) updateFields.company = company.trim();
        if (address) updateFields.address = address.trim();
        if (photo) updateFields.photo = photo;
        if (logo) updateFields.logo = logo;

        const updatedUser = await User.findByIdAndUpdate(req.user._id, updateFields, { new: true });

        if (!updatedUser) {
            return res.json({ error: 'User not found' });
        }

        updatedUser.password = undefined;
        return res.json(updatedUser);
    } catch (err){
        console.log(err);
        return res.json({error : 'Something went wrong. Try again later.'});
    }
}