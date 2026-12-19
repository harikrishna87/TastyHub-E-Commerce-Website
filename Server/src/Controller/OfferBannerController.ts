import { Request, Response } from "express";
import { Types } from "mongoose";
import OfferBanner from "../Models/OfferBanner";
import { getPublicErrorMessage } from "../Utils/security";

const defaultBanners = [
  {
    title: "Royal Biryani Feast",
    subtitle: "Experience the rich, authentic flavors of slow-cooked gourmet biryanis.",
    image: "/biryani_banner.png",
    linkCategory: "NonVeg",
    discountText: "ROYALBIRYANI",
    isActive: true
  },
  {
    title: "Gourmet Craft Burgers",
    subtitle: "Juicy hand-pressed patties, toasted brioche buns, and house-made sauces.",
    image: "/burgers_banner.png",
    linkCategory: "Burgers",
    discountText: "BURGERCRUSH",
    isActive: true
  },
  {
    title: "Woodfired Artisanal Pizzas",
    subtitle: "Hand-stretched dough baked to perfection in traditional stone ovens.",
    image: "/pizzas_banner.png",
    linkCategory: "Pizzas",
    discountText: "PIZZALOVE",
    isActive: true
  },
  {
    title: "Sweet Tooth Delights",
    subtitle: "Indulge in premium molten cakes, artisanal gelatos, and traditional sweets.",
    image: "/desserts_banner.png",
    linkCategory: "Desserts",
    discountText: "SWEETCAKE",
    isActive: true
  },
  {
    title: "Fresh Garden Harvest",
    subtitle: "Nutrient-dense, organic green bowls and pure vegetarian specialties.",
    image: "/veg_banner.png",
    linkCategory: "Veg",
    discountText: "HEALTHYVEG",
    isActive: true
  }
];

export const getAllBanners = async (req: Request, res: Response) => {
  try {
    let banners = await OfferBanner.find({});

    const hasOldBanners = banners.some(
      (b) =>
        b.title === "Flat 50% Off On First Order" ||
        b.title === "Weekend Combo Feasts" ||
        b.image.includes("unsplash.com")
    );

    if (banners.length === 0 || hasOldBanners) {
      console.log("🌱 Resetting and seeding new custom gourmet banners...");
      await OfferBanner.deleteMany({});
      await OfferBanner.insertMany(defaultBanners);
      banners = await OfferBanner.find({});
    }

    res.status(200).json({
      success: true,
      count: banners.length,
      data: banners
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(error, "Failed to fetch banners")
    });
  }
};

export const createBanner = async (req: Request, res: Response) => {
  try {
    const { title, subtitle, image, linkCategory, discountText, isActive } = req.body;

    if (!title || !subtitle || !image || !linkCategory || !discountText) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields (title, subtitle, image, linkCategory, discountText)"
      });
    }

    const banner = await OfferBanner.create({
      title,
      subtitle,
      image,
      linkCategory,
      discountText,
      isActive: isActive !== undefined ? isActive : true
    });

    res.status(201).json({
      success: true,
      message: "Offer banner created successfully!",
      data: banner
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(error, "Failed to create banner")
    });
  }
};

export const updateBanner = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid banner ID format" });
    }
    let banner = await OfferBanner.findById(id);

    if (!banner) {
      return res.status(404).json({
        success: false,
        message: "Offer banner not found"
      });
    }

    const allowedFields = ["title", "subtitle", "image", "linkCategory", "discountText", "isActive"] as const;
    const updateData: Record<string, any> = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    banner = await OfferBanner.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: "Offer banner updated successfully!",
      data: banner
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(error, "Failed to update banner")
    });
  }
};

export const deleteBanner = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid banner ID format" });
    }
    const banner = await OfferBanner.findById(id);

    if (!banner) {
      return res.status(404).json({
        success: false,
        message: "Offer banner not found"
      });
    }

    await OfferBanner.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: "Offer banner deleted successfully!"
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(error, "Failed to delete banner")
    });
  }
};
