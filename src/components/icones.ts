// Icônes au trait (Lucide, licence ISC) et logos de marques (Simple Icons, CC0).
// Seules les icônes utilisées sont importées.
import airVent from 'lucide-static/icons/air-vent.svg?raw';
import tv from 'lucide-static/icons/tv.svg?raw';
import coffee from 'lucide-static/icons/coffee.svg?raw';
import cookingPot from 'lucide-static/icons/cooking-pot.svg?raw';
import microwave from 'lucide-static/icons/microwave.svg?raw';
import refrigerator from 'lucide-static/icons/refrigerator.svg?raw';
import showerHead from 'lucide-static/icons/shower-head.svg?raw';
import bedDouble from 'lucide-static/icons/bed-double.svg?raw';
import users from 'lucide-static/icons/users.svg?raw';
import keyRound from 'lucide-static/icons/key-round.svg?raw';
import calendarCheck from 'lucide-static/icons/calendar-check.svg?raw';
import sparkles from 'lucide-static/icons/sparkles.svg?raw';
import chartLine from 'lucide-static/icons/chart-line.svg?raw';
import camera from 'lucide-static/icons/camera.svg?raw';
import messageCircle from 'lucide-static/icons/message-circle.svg?raw';
import phone from 'lucide-static/icons/phone.svg?raw';
import mail from 'lucide-static/icons/mail.svg?raw';
import mapPin from 'lucide-static/icons/map-pin.svg?raw';
import shirt from 'lucide-static/icons/shirt.svg?raw';
import sofa from 'lucide-static/icons/sofa.svg?raw';
import washingMachine from 'lucide-static/icons/washing-machine.svg?raw';
import clipboardCheck from 'lucide-static/icons/clipboard-check.svg?raw';
import heartHandshake from 'lucide-static/icons/heart-handshake.svg?raw';
import chevronLeft from 'lucide-static/icons/chevron-left.svg?raw';
import chevronRight from 'lucide-static/icons/chevron-right.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';
import arrowUpRight from 'lucide-static/icons/arrow-up-right.svg?raw';
import lamp from 'lucide-static/icons/lamp.svg?raw';
import bath from 'lucide-static/icons/bath.svg?raw';
import utensils from 'lucide-static/icons/utensils-crossed.svg?raw';
import houseHeart from 'lucide-static/icons/house-plus.svg?raw';
import megaphone from 'lucide-static/icons/megaphone.svg?raw';
import squarePen from 'lucide-static/icons/square-pen.svg?raw';
import clock from 'lucide-static/icons/clock.svg?raw';
import info from 'lucide-static/icons/info.svg?raw';
import eye from 'lucide-static/icons/eye.svg?raw';
import doorOpen from 'lucide-static/icons/door-open.svg?raw';
import quote from 'lucide-static/icons/quote.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import ruler from 'lucide-static/icons/ruler.svg?raw';
import images from 'lucide-static/icons/images.svg?raw';
import handHeart from 'lucide-static/icons/hand-heart.svg?raw';
import notebookPen from 'lucide-static/icons/notebook-pen.svg?raw';
import droplets from 'lucide-static/icons/droplets.svg?raw';
import wallet from 'lucide-static/icons/wallet.svg?raw';
import receipt from 'lucide-static/icons/receipt-text.svg?raw';
import wifi from 'lucide-static/icons/wifi.svg?raw';
import house from 'lucide-static/icons/house.svg?raw';
import whatsapp from 'simple-icons/icons/whatsapp.svg?raw';
import airbnb from 'simple-icons/icons/airbnb.svg?raw';
import booking from 'simple-icons/icons/bookingdotcom.svg?raw';

export const traits = {
  climatisation: airVent, tv, cafe: coffee, cuisine: cookingPot, microondes: microwave,
  refrigerateur: refrigerator, douche: showerHead, lit: bedDouble, voyageurs: users,
  cle: keyRound, calendrier: calendarCheck, menage: sparkles, tarifs: chartLine, photo: camera,
  message: messageCircle, telephone: phone, email: mail, lieu: mapPin, linge: shirt,
  canape: sofa, laveVaisselle: droplets, laveLinge: washingMachine, wifi, suivi: clipboardCheck, accueil: heartHandshake,
  precedent: chevronLeft, suivant: chevronRight, fermer: x, externe: arrowUpRight, lampe: lamp,
  salleDeBain: bath, couverts: utensils, maison: houseHeart, commercialisation: megaphone,
  annonce: squarePen, horloge: clock, info, transparence: eye, arrivee: doorOpen, citation: quote,
  coche: check, surface: ruler, galerie: images, soin: handHeart, etude: notebookPen, logement: house, revenus: wallet, depenses: receipt,
} as const;

export const marques = { whatsapp, airbnb, booking } as const;

export type NomIcone = keyof typeof traits | keyof typeof marques;
