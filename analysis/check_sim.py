import pandas as pd
F='app/data/moodi_2026_sponsor_sim.xlsx'
r=lambda s: pd.read_excel(F,sheet_name=s)
oh=r('Opportunity history').drop_duplicates('history_id'); po=r('Partner opportunities'); inv=r('Invoices'); pay=r('Payments'); b=r('Brands')
ol=oh.sort_values('effective_at').groupby('opportunity_id').tail(1).merge(po[['opportunity_id','support_type','originating_campaign_name','slot_id','brand_id']],on='opportunity_id',suffixes=('','_o'))
w=ol[ol.stage=='partner_confirmed']
cash=w[w.support_type=='cash']
print('signed',len(w),'cash deals',len(cash),'cash value',cash.confirmed_value_inr.sum(),'inkind',w[w.support_type=='in_kind'].confirmed_value_inr.sum())
print(pd.crosstab(ol.originating_campaign_name, ol.stage, margins=True).to_string())
print(cash.groupby('originating_campaign_name').confirmed_value_inr.agg(['count','sum']))
print('invoiced',inv.amount_inr.sum(),'collected',pay.amount_inr.sum())
inv['paid']=inv.invoice_id.map(pay.groupby('invoice_id').amount_inr.sum()).fillna(0)
od=inv[(inv.due_at<'2026-11-29 23:59')&(inv.paid<inv.amount_inr)]; print('overdue',od.amount_inr.sum()-od.paid.sum(), len(od))
print('signed cash not invoiced', cash.confirmed_value_inr.sum()-inv.amount_inr.sum())
op=ol[ol.stage.isin(['prospecting','contacted','proposal_sent','negotiating'])]
print('open pipeline', len(op), op.proposed_value_inr.sum())
seg=b.set_index('brand_id').segment
print(cash.assign(seg=cash.brand_id.map(seg)).groupby('seg').confirmed_value_inr.agg(['count','sum']))
tier=r('Inventory').set_index('slot_id').tier
print(cash.assign(tier=cash.slot_id.map(tier)).groupby('tier').confirmed_value_inr.agg(['count','sum']))
print('weekly signed cash', cash.groupby(cash.effective_at.dt.to_period('W')).confirmed_value_inr.sum().to_string())
