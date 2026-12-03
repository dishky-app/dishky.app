/** Template thumbnails (screenshots of each template's first screen), keyed by 'site-<id>' / 'email-<id>'. */
import email_birthday_treat from "./thumbs/email-birthday-treat.jpg";
import email_catering_packages from "./thumbs/email-catering-packages.jpg";
import email_chefs_special from "./thumbs/email-chefs-special.jpg";
import email_event_invite from "./thumbs/email-event-invite.jpg";
import email_feedback_survey from "./thumbs/email-feedback-survey.jpg";
import email_festival_greeting from "./thumbs/email-festival-greeting.jpg";
import email_gift_card from "./thumbs/email-gift-card.jpg";
import email_grand_opening from "./thumbs/email-grand-opening.jpg";
import email_happy_hour from "./thumbs/email-happy-hour.jpg";
import email_holiday_hours from "./thumbs/email-holiday-hours.jpg";
import email_loyalty_rewards from "./thumbs/email-loyalty-rewards.jpg";
import email_new_menu from "./thumbs/email-new-menu.jpg";
import email_newsletter from "./thumbs/email-newsletter.jpg";
import email_order_receipt from "./thumbs/email-order-receipt.jpg";
import email_promo_offer from "./thumbs/email-promo-offer.jpg";
import email_reservation_confirmed from "./thumbs/email-reservation-confirmed.jpg";
import email_thank_you from "./thumbs/email-thank-you.jpg";
import email_we_miss_you from "./thumbs/email-we-miss-you.jpg";
import email_black_friday_feast from "./thumbs/email-black-friday-feast.jpg";
import email_win_back_journey from "./thumbs/email-win-back-journey.jpg";
import email_weekend_special from "./thumbs/email-weekend-special.jpg";
import email_welcome_subscriber from "./thumbs/email-welcome-subscriber.jpg";
import site_brew_bean from "./thumbs/site-brew-bean.jpg";
import site_fire_smoke from "./thumbs/site-fire-smoke.jpg";
import site_green_plate from "./thumbs/site-green-plate.jpg";
import site_midnight_velvet from "./thumbs/site-midnight-velvet.jpg";
import site_harvest_table from "./thumbs/site-harvest-table.jpg";
import site_lantern_house from "./thumbs/site-lantern-house.jpg";
import site_coral_shack from "./thumbs/site-coral-shack.jpg";
import site_maison_lumiere from "./thumbs/site-maison-lumiere.jpg";
import site_casa_fiesta from "./thumbs/site-casa-fiesta.jpg";
import site_neon_ramen from "./thumbs/site-neon-ramen.jpg";
import site_olive_grove from "./thumbs/site-olive-grove.jpg";
import site_pressed_juice from "./thumbs/site-pressed-juice.jpg";
import site_chai_adda from "./thumbs/site-chai-adda.jpg";
import site_napoli from "./thumbs/site-napoli.jpg";
import site_ocean_catch from "./thumbs/site-ocean-catch.jpg";
import site_saffron from "./thumbs/site-saffron.jpg";
import site_spice_route from "./thumbs/site-spice-route.jpg";
import site_sushi_zen from "./thumbs/site-sushi-zen.jpg";
import site_sweet_crumbs from "./thumbs/site-sweet-crumbs.jpg";
import site_urban_bites from "./thumbs/site-urban-bites.jpg";

const THUMBS = {
  "email-birthday-treat": email_birthday_treat,
  "email-catering-packages": email_catering_packages,
  "email-chefs-special": email_chefs_special,
  "email-event-invite": email_event_invite,
  "email-feedback-survey": email_feedback_survey,
  "email-festival-greeting": email_festival_greeting,
  "email-gift-card": email_gift_card,
  "email-grand-opening": email_grand_opening,
  "email-happy-hour": email_happy_hour,
  "email-holiday-hours": email_holiday_hours,
  "email-loyalty-rewards": email_loyalty_rewards,
  "email-new-menu": email_new_menu,
  "email-newsletter": email_newsletter,
  "email-order-receipt": email_order_receipt,
  "email-promo-offer": email_promo_offer,
  "email-reservation-confirmed": email_reservation_confirmed,
  "email-thank-you": email_thank_you,
  "email-we-miss-you": email_we_miss_you,
  "email-black-friday-feast": email_black_friday_feast,
  "email-win-back-journey": email_win_back_journey,
  "email-weekend-special": email_weekend_special,
  "email-welcome-subscriber": email_welcome_subscriber,
  "site-brew-bean": site_brew_bean,
  "site-fire-smoke": site_fire_smoke,
  "site-green-plate": site_green_plate,
  "site-napoli": site_napoli,
  "site-ocean-catch": site_ocean_catch,
  "site-saffron": site_saffron,
  "site-spice-route": site_spice_route,
  "site-sushi-zen": site_sushi_zen,
  "site-sweet-crumbs": site_sweet_crumbs,
  "site-urban-bites": site_urban_bites,
  "site-midnight-velvet": site_midnight_velvet,
  "site-harvest-table": site_harvest_table,
  "site-lantern-house": site_lantern_house,
  "site-coral-shack": site_coral_shack,
  "site-maison-lumiere": site_maison_lumiere,
  "site-casa-fiesta": site_casa_fiesta,
  "site-neon-ramen": site_neon_ramen,
  "site-olive-grove": site_olive_grove,
  "site-pressed-juice": site_pressed_juice,
  "site-chai-adda": site_chai_adda,
};
export const siteThumb = (id) => THUMBS[`site-${id}`];
export const emailThumb = (id) => THUMBS[`email-${id}`];
export default THUMBS;
