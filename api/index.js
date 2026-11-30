// The old json-server API is intentionally disabled in production.
export default function handler(req,res){
    return res.status(410).json({code:'fake-api-retired',detail:'Use the official AgroFlet REST API.'});
}
