import Cart, { ICartItem } from "../Models/Cart_Items";
import Product from "../Models/Products";
import Discount from "../Models/Discount";
import { Request, Response, NextFunction } from "express";

const Add_Cart_item = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?._id;
        if (!userId) {
            res.status(401).json({ success: false, message: "Not authorized, please log in" });
            return;
        }

        const newItem = req.body as ICartItem;
        
        if (!newItem.name || typeof newItem.name !== 'string' || !newItem.image || typeof newItem.image !== 'string' || !newItem.category || typeof newItem.category !== 'string') {
            res.status(400).json({ success: false, message: "Missing or invalid required fields" });
            return;
        }

        const requestedQty = Math.floor(Number(newItem.quantity));
        if (!Number.isFinite(requestedQty) || requestedQty < 1 || requestedQty > 50) {
            res.status(400).json({ success: false, message: "Quantity must be an integer between 1 and 50" });
            return;
        }

        const escapedName = newItem.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const catalogProduct = await Product.findOne({ title: new RegExp(`^${escapedName}$`, 'i') }).lean();
        let originalPrice = Number(newItem.original_price);
        let discountPrice = Number(newItem.discount_price);

        if (catalogProduct) {
            originalPrice = catalogProduct.price;
            const activeDiscounts = await Discount.find({ isActive: true }).lean();
            let maxDiscount = 0;
            for (const d of activeDiscounts) {
                const targetVal = String(d?.targetValue || '').toLowerCase();
                if (d?.targetType === 'product' && targetVal === catalogProduct.title.toLowerCase()) {
                    maxDiscount = Math.max(maxDiscount, d.discountPercentage || 0);
                } else if (d?.targetType === 'category' && targetVal === catalogProduct.category.toLowerCase()) {
                    maxDiscount = Math.max(maxDiscount, d.discountPercentage || 0);
                }
            }
            discountPrice = maxDiscount > 0 ? Number((originalPrice * (1 - maxDiscount / 100)).toFixed(2)) : originalPrice;
        } else if (!Number.isFinite(originalPrice) || originalPrice <= 0 || !Number.isFinite(discountPrice) || discountPrice <= 0) {
            res.status(400).json({ success: false, message: "Invalid item price" });
            return;
        }

        const sanitizedItem: ICartItem = {
            name: catalogProduct ? catalogProduct.title : newItem.name.trim().slice(0, 150),
            image: catalogProduct ? catalogProduct.image : newItem.image.trim().slice(0, 500),
            original_price: originalPrice,
            discount_price: discountPrice,
            quantity: requestedQty,
            category: catalogProduct ? catalogProduct.category : newItem.category.trim().slice(0, 80),
            description: typeof newItem.description === 'string' ? newItem.description.slice(0, 500) : '',
        };

        let cart = await Cart.findOne({ user: userId });
        if (!cart) {
            cart = new Cart({ user: userId, items: [sanitizedItem] });
        } else {
            const itemIndex = cart.items.findIndex(item => item.name.toLowerCase() === sanitizedItem.name.toLowerCase());
            if (itemIndex > -1) {
                cart.items[itemIndex].quantity = Math.min(50, cart.items[itemIndex].quantity + sanitizedItem.quantity);
                cart.items[itemIndex].original_price = sanitizedItem.original_price;
                cart.items[itemIndex].discount_price = sanitizedItem.discount_price;
            } else {
                cart.items.push(sanitizedItem);
            }
        }
        await cart.save();
        res.status(200).json({
            success: true,
            message: "Item added to cart successfully",
            items: cart.items
        });
    } catch (err: any) {
        console.error("Error adding item to cart:", err);
        res.status(500).json({ success: false, message: "Error occurred while adding item to cart" });
    }
};

const Get_Cart_Items = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?._id;
        if (!userId) {
            res.status(401).json({ success: false, message: "Not authorized, please log in" });
            return;
        }

        const cart = await Cart.findOne({ user: userId });
        res.status(200).json({
            success: true,
            message: "Cart details fetched successfully",
            Cart_Items: cart?.items || []
        });
    } catch (err: any) {
        console.error("Error fetching cart items:", err);
        res.status(500).json({ success: false, message: "Error occurred while fetching cart details" });
    }
};

const Delete_Cart_Item = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?._id;
        if (!userId) {
            res.status(401).json({ success: false, message: "Not authorized, please log in" });
            return;
        }

        const { name } = req.params;
        if (!name) {
            res.status(400).json({ success: false, message: "Item name is required" });
            return;
        }

        const cart = await Cart.findOne({ user: userId }); 
        if (!cart) {
            res.status(404).json({ success: false, message: "Cart not found" });
            return;
        }
        
        const initialLength = cart.items.length;
        cart.items = cart.items.filter(item => item.name.toLowerCase() !== name.toLowerCase());
        
        if (cart.items.length === initialLength) {
            res.status(404).json({ success: false, message: "Item not found in cart" });
            return;
        }

        await cart.save();
        res.status(200).json({
            success: true,
            message: "Cart item deleted successfully"
        });
    } catch (err: any) {
        console.error("Error deleting cart item:", err);
        res.status(500).json({ success: false, message: "Error occurred while deleting the cart item" });
    }
};

const Update_Cart_Item_Quantity = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?._id;
        if (!userId) {
            res.status(401).json({ success: false, message: "Not authorized, please log in" });
            return;
        }

        const { _id, quantity } = req.body;
        if (!_id || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
            res.status(400).json({
                success: false,
                message: "Invalid _id or quantity. Quantity must be an integer between 1 and 50."
            });
            return;
        }
        
        const cart = await Cart.findOne({ user: userId });
        if (!cart) {
            res.status(404).json({
                success: false,
                message: "Cart not found"
            });
            return;
        }
        
        const itemIndex = cart.items.findIndex(item => item._id?.toString() === _id);
        if (itemIndex === -1) {
            res.status(404).json({
                success: false,
                message: "Item not found in cart"
            });
            return;
        }
        
        cart.items[itemIndex].quantity = quantity;
        await cart.save();
        res.status(200).json({
            success: true,
            message: "Cart item quantity updated successfully",
            item: cart.items[itemIndex]
        });
    } catch (err: any) {
        console.error("Error updating cart item quantity:", err);
        res.status(500).json({
            success: false,
            message: "Error occurred while updating the quantity"
        });
    }
};

const Clear_Cart = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?._id;
        if (!userId) {
            res.status(401).json({ success: false, message: "Not authorized, please log in" });
            return;
        }

        const cart = await Cart.findOne({ user: userId });
        if (!cart) {
            res.status(200).json({
                success: true,
                message: "Cart already empty or not found for this user."
            });
            return;
        }
        cart.items = [];
        await cart.save();
        
        res.status(200).json({
            success: true,
            message: "Cart cleared successfully"
        });
    } catch (err: any) {
        console.error("Error clearing cart:", err);
        res.status(500).json({
            success: false,
            message: "Error occurred while clearing the cart"
        });
    }
};

export {
    Add_Cart_item,
    Get_Cart_Items,
    Delete_Cart_Item,
    Update_Cart_Item_Quantity,
    Clear_Cart
};