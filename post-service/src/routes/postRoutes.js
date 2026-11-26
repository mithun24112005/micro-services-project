import express from "express";
import { createPost, getAllPosts, getPost, deletePost } from "../controllers/postController.js";
import authenticateRequest from "../middleware/authMiddleware.js";

const router = express.Router();

// middleware to check if the user is authenticated
router.use(authenticateRequest);

router.post("/create-post", createPost);
router.get("/get-all-posts", getAllPosts);
router.get("/get-post/:postId", getPost);
router.delete("/delete-post/:postId", deletePost);

export default router;