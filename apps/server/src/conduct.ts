export function abusive(value:string){
 const text=value.normalize("NFKC").toLowerCase().replace(/[\u200b-\u200f\u202a-\u202e]/g,"");
 return /\b(?:fuck(?:ing)?|asshole|bitch|motherfucker|kill yourself|madarchod|bhenchod|behenchod)\b/i.test(text);
}
export function moderated(value:string){
 return !abusive(value) && !/[\u202a-\u202e\u2066-\u2069]/.test(value);
}
