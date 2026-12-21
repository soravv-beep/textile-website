import BulkEnquiry from "../models/BulkEnquiry.js";
import ContactEnquiry from "../models/ContactEnquiry.js";
import User from "../models/User.js";

// GET /api/admin/enquiries
export const getAdminEnquiries = async (req, res) => {
  try {
    const [bulkEnquiries, contactEnquiries] = await Promise.all([
      BulkEnquiry.find().sort({ createdAt: -1 }).lean(),
      ContactEnquiry.find().sort({ createdAt: -1 }).lean(),
    ]);

    return res.status(200).json({
      success: true,
      totalBulkEnquiries: bulkEnquiries.length,
      totalContactEnquiries: contactEnquiries.length,
      bulkEnquiries,
      contactEnquiries,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET /api/admin/users
export const getAdminUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("-password -resetPasswordToken -resetPasswordExpire")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      totalUsers: users.length,
      users,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
