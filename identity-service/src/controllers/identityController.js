import logger from '../utils/logger.js';
import {validateRegistration,validateLogin} from '../utils/validation.js'
import User from '../models/User.js';
import {generateToken} from '../utils/generateToken.js';
import RefreshToken from '../models/RefreshToken.js';


// user registration
const registerUser = async (req, res) => {
    logger.info('Registering user...');
    try{
        const { error } = validateRegistration(req.body);
        if (error) {
            logger.warn('Validation error:', error.details[0].message);
            return res.status(400).json({ success: false, message: error.details[0].message });
        }
        const { username, email, password } = req.body;
        let user = await User.findOne({ $or: [{ email }, { username }] });
        if (user) {
            logger.warn('User already exists ...');
            return res.status(400).json({ success: false, message: 'User already exists' });
        }
        user=new User({ username, email, password });
        await user.save();
        logger.info('User registered successfully');
        const { accessToken, refreshToken } = await generateToken(user);
        res.status(201).json({ success: true, message: 'User registered successfully', accessToken, refreshToken });
    }
    catch (error) {
        logger.error('Error registering user:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

// user login
const loginUser = async (req, res) => {
    logger.info('Logging in user...');
    try{
        const {error}=validateLogin(req.body);
        if(error){
            logger.warn('Validation error:', error.details[0].message);
            return res.status(400).json({ success: false, message: error.details[0].message });
        }
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) {
            logger.warn('User not found ...');
            return res.status(400).json({ success: false, message: 'Invalid email or password' });
        }
        // user valid password or not 
        const isValidPassword = await user.comparePassword(password);
        if (!isValidPassword) {
            logger.warn('Invalid password ...');
            return res.status(400).json({ success: false, message: 'Invalid email or password' });
        }
        const { accessToken, refreshToken } = await generateToken(user);
        logger.info('User logged in successfully');
        res.status(200).json({ success: true, message: 'User logged in successfully', accessToken, refreshToken, user: { id: user._id } });
    }
    catch(error){
        logger.error('Error logging in user:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

// refresh token
const refreshTokenUser = async (req, res) => {
    logger.info('Refreshing token...'); 
    try{
        const { refreshToken } = req.body;
        if (!refreshToken) {
            logger.warn('Refresh token not provided ...');
            return res.status(400).json({ success: false, message: 'Refresh token is required' });
        }
        const storedRefreshToken = await RefreshToken.findOne({ token: refreshToken });
        if(!storedRefreshToken || storedRefreshToken.expiresAt < new Date()){
            logger.warn('Invalid refresh token or expired...');
            return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
        }
        const user = await User.findById(storedRefreshToken.userId);
        if(!user){
            logger.warn('User not found for the provided refresh token...');
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const { accessToken, refreshToken: newRefreshToken } = await generateToken(user);
        await RefreshToken.deleteOne({_id: storedRefreshToken._id });
        logger.info('Token refreshed successfully');
        res.status(200).json({ success: true, message: 'Token refreshed successfully', accessToken, refreshToken: newRefreshToken });
    }
    catch(error){
        logger.error('Error refreshing token...', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

// logout
const logoutUser = async (req, res) => {
    logger.info('Logging out user...');
    try{
        const { refreshToken } = req.body;
        if (!refreshToken) {
            logger.warn('Refresh token not provided ...');
            return res.status(400).json({ success: false, message: 'Refresh token is required' });
        }
        await RefreshToken.deleteOne({ token: refreshToken });
        logger.info('User logged out successfully refresh token deleted...');
        res.status(200).json({ success: true, message: 'User logged out successfully' });
    }
    catch(error){
        logger.error('Error logging out user:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

export { registerUser, loginUser, refreshTokenUser, logoutUser };