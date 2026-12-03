//! Proximus bitcoin SDK. Backend secrets only; configurable hosted or self-hosted API.
mod bitcoin;
#[allow(dead_code)]
mod core;
pub use bitcoin::*;
pub use core::*;

mod protection;
pub use protection::*;

mod payment;
pub use payment::*;
