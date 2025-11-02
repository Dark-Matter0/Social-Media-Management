import express from "express";
import { PrismaClient } from "@prisma/client";

const router = express.Router();
const prisma = new PrismaClient();

// CREATE a post (text or media)
router.post("/create", async (req, res) => {
  try {
    const { userId, caption, mediaUrl, postType } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }

   const [post] = await prisma.$transaction([
   prisma.post.create({ data: { userId, caption, mediaUrl, postType } }),
   prisma.user.update({ where: { id: userId }, data: { postcount: { increment: 1 } } }),
   ]);

    res.status(201).json(post);
  } catch (err) {
    console.error("Error creating post:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET all posts
router.get("/", async (req, res) => {
  try {
    const posts = await prisma.post.findMany({
      orderBy: { postedAt: "desc" },
      include: { author: { select: { username: true } } },
    });
    res.json(posts);
  } catch (err) {
    console.error("Error fetching posts:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET posts by a specific user
router.get("/user/:id", async (req, res) => {
  try {
    const userId = req.params.id; // cuid string
    const posts = await prisma.post.findMany({
      where: { userId },
      orderBy: { postedAt: "desc" },
    });
    res.json(posts);
  } catch (err) {
    console.error("Error fetching user posts:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET /posts/explore?limit=20&cursor=<postId>
// Returns latest posts from PUBLIC accounts (no follow required).
router.get("/explore", async (req, res) => {
  try {
    const take = Math.min(50, Number(req.query.limit) || 20);
    const cursorId = req.query.cursor ? String(req.query.cursor) : null;

    const rows = await prisma.post.findMany({
      where: {
        author: { accountType: "PUBLIC" }, // only public users
      },
      orderBy: { postedAt: "desc" },
      take: take + 1,
      ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
      select: {
        id: true,
        mediaUrl: true,
        caption: true,
        postedAt: true,
        author: { select: { id: true, username: true } },
      },
    });

    const hasMore = rows.length > take;
    const items = rows.slice(0, take).map((p) => ({
      id: p.id,
      mediaUrl: p.mediaUrl,
      caption: p.caption || "",
      postedAt: p.postedAt,
      author: p.author,
    }));

    res.json({ items, nextCursor: hasMore ? rows[rows.length - 1].id : null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Explore feed failed" });
  }
});


export default router;
