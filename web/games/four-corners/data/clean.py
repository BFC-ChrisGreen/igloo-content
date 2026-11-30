import pandas as pd, glob, csv, json, re
rows=[]
for f in sorted(glob.glob('*till_*.csv')):
    r=list(csv.reader(open(f)))
    for i,x in enumerate(r[1:],2):
        broken=len(x)==12
        if broken: x=x[:3]+[x[3]+','+x[4]]+x[5:]
        d=dict(zip(r[0],x)); d['line']=i; d['broken']=broken; rows.append(d)
raw=pd.DataFrame(rows)
df=raw.copy()
df['site']=df.site.str.strip().str.lower().map({'cleveleys':'Cleveleys','fleetwood':'Fleetwood','poulton':'Poulton','stannes':'St Annes'})
df['item']=df['item'].str.strip()
df.loc[df['item'].str.lower()=='flat white','item']='Flat White'
df['up']=pd.to_numeric(df.unitPrice.str.replace('£','').str.strip(),errors='coerce')
df['q']=pd.to_numeric(df.quantity); df['disc']=pd.to_numeric(df.discount)
def ts(s):
    for fmt in ('%Y-%m-%d %H:%M:%S','%Y/%m/%d %H:%M:%S','%d %b %Y %H:%M'):
        try: return pd.to_datetime(s,format=fmt)
        except: pass
df['ts']=df.timestamp.map(ts)
price=df[(df.line!=5)&~df.broken].groupby('item').up.median()
df['up']=df.up.fillna(df['item'].map(price))
df=df[df.transactionId.str.match(r'^T\d{7}$')]        # duplicates
df=df[(df.q>0)&(df.q<100)]                              # qty 0, -2, 9999
df=df[~df.broken]                                       # broken toastie rows
df['rev']=df.q*df.up-df.disc
df['loy']=df.loyaltyId!=''
