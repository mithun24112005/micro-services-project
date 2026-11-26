import express from 'express';
import { registerUser, loginUser ,refreshTokenUser, logoutUser} from '../controllers/identityController.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/refresh-token', refreshTokenUser);
router.post('/logout', logoutUser);

export default router;